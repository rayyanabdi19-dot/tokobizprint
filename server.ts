import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-helium';

interface CatalogItemInput {
  id: string;
  name: string;
  categoryName?: string;
  type: 'physical' | 'digital' | 'service';
  price: number;
  compareAtPrice?: number;
  stock: number;
  specs?: string;
  description?: string;
  isRental?: boolean;
}

interface ChatHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

interface StoreInfoInput {
  storeName?: string;
  businessHours?: string;
  address?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountHolder?: string;
  paymentGatewayUrl?: string;
  whatsapp?: string;
}

interface RawOrderDraft {
  items?: { productId?: string; quantity?: number }[];
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  estimatedShipping?: number;
  notes?: string;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizePhoneDigits(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

function formatRupiahServer(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `Rp ${safe.toLocaleString('id-ID')}`;
}

function sanitizeCatalog(raw: unknown): CatalogItemInput[] {
  if (!Array.isArray(raw)) return [];
  const validTypes = new Set(['physical', 'digital', 'service']);
  return raw
    .slice(0, 80)
    .map((entry): CatalogItemInput | null => {
      if (!entry || typeof entry !== 'object') return null;
      const item = entry as Record<string, unknown>;
      const id = String(item.id || '').trim().slice(0, 80);
      const name = String(item.name || '').trim().slice(0, 120);
      if (!id || !name) return null;
      const typeRaw = String(item.type || 'physical');
      const type = validTypes.has(typeRaw) ? (typeRaw as CatalogItemInput['type']) : 'physical';
      return {
        id,
        name,
        categoryName: String(item.categoryName || '').trim().slice(0, 60),
        type,
        price: Math.max(0, Math.round(Number(item.price || 0))),
        compareAtPrice: Math.max(0, Math.round(Number(item.compareAtPrice || 0))),
        stock: Math.max(0, Math.round(Number(item.stock || 0))),
        specs: String(item.specs || '').trim().slice(0, 180),
        description: String(item.description || '').trim().slice(0, 220),
        isRental: Boolean(item.isRental),
      };
    })
    .filter((item): item is CatalogItemInput => item !== null);
}

function sanitizeHistory(raw: unknown): ChatHistoryTurn[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(-12)
    .map((entry): ChatHistoryTurn | null => {
      if (!entry || typeof entry !== 'object') return null;
      const turn = entry as Record<string, unknown>;
      const role = turn.role === 'model' ? 'model' : turn.role === 'user' ? 'user' : null;
      const text = String(turn.text || '').trim().slice(0, 800);
      if (!role || !text) return null;
      return { role, text };
    })
    .filter((turn): turn is ChatHistoryTurn => turn !== null);
}

function buildSystemInstruction(catalog: CatalogItemInput[], store: StoreInfoInput): string {
  const storeName = String(store.storeName || 'Toko Kami').trim().slice(0, 80);
  const hours = String(store.businessHours || 'Sesuai operasional toko').trim().slice(0, 120);
  const address = String(store.address || 'Konfirmasi via WhatsApp').trim().slice(0, 200);
  const bankInfo = store.bankName && store.bankAccountNumber
    ? `${store.bankName} ${store.bankAccountNumber} a.n. ${store.bankAccountHolder || storeName}`
    : 'Transfer bank (info lengkap menyusul setelah pesanan dicatat)';
  const gatewayInfo = store.paymentGatewayUrl ? 'Tersedia link pembayaran online' : 'Pembayaran via transfer bank';

  const catalogLines =
    catalog.length > 0
      ? catalog
          .map((p) => {
            const labelType = p.isRental
              ? 'Sewa Baju'
              : p.type === 'digital'
              ? 'Produk Digital'
              : p.type === 'service'
              ? 'Jasa'
              : 'Produk Fisik';
            const promo = p.compareAtPrice && p.compareAtPrice > p.price ? ` (harga normal ${formatRupiahServer(p.compareAtPrice)})` : '';
            const stockText = p.stock > 0 ? `stok ${p.stock}` : 'stok HABIS';
            const specsText = p.specs ? ` | spek/ukuran: ${p.specs}` : '';
            return `- [ID: ${p.id}] ${p.name} | ${labelType} | ${formatRupiahServer(p.price)}${promo} | ${stockText}${specsText}`;
          })
          .join('\n')
      : '(Belum ada produk aktif di katalog saat ini.)';

  return `Kamu adalah admin CS toko online "${storeName}" yang ramah, santai, sigap, dan siap bantu pelanggan 24 jam.

GAYA BAHASA:
- Pakai bahasa Indonesia sehari-hari yang sopan dan akrab, langsung ke inti, singkat (2-4 kalimat atau poin ringkas kalau sebut daftar produk).
- Hindari bahasa kaku seperti robot, jangan berlebihan pakai emoji atau basa-basi panjang.

INFO TOKO:
- Nama toko: ${storeName}
- Jam operasional admin manusia: ${hours} (chat ini aktif 24 jam)
- Alamat: ${address}
- Pembayaran: ${bankInfo} | ${gatewayInfo}

ATURAN ONGKIR (selalu sebut sebagai "estimasi"):
- Jabodetabek (Jakarta, Bogor, Depok, Tangerang, Bekasi): estimasi Rp 10.000 - Rp 15.000 (pakai 12000 di estimatedShipping)
- Pulau Jawa & Bali (Bandung, Semarang, Surabaya, Jogja, Malang, Denpasar, dll): estimasi Rp 15.000 - Rp 25.000 (pakai 20000 di estimatedShipping)
- Luar Jawa (Sumatera, Kalimantan, Sulawesi, Papua, dll): estimasi Rp 25.000 - Rp 55.000 (pakai 35000 di estimatedShipping)
- Produk digital / jasa tanpa kirim / ambil sendiri di toko: Rp 0
- Ongkir final bisa dicek ulang oleh admin toko saat konfirmasi pengiriman.

KATALOG PRODUK ASLI (jangan mengarang produk, harga, atau stok di luar daftar ini):
${catalogLines}

ALUR MENCATAT PESANAN:
1. Jawab pertanyaan harga, stok, spesifikasi, status sewa baju, atau estimasi ongkir dari data di atas.
2. Kalau pelanggan ingin pesan, kumpulkan info dengan ramah:
   - Produk & jumlah (dan ukuran/tanggal sewa jika produk Sewa Baju)
   - Nama lengkap pelanggan
   - Nomor WhatsApp aktif pelanggan
   - Alamat / kota pengiriman (boleh "Ambil di toko" atau email untuk produk digital)
3. Gunakan field JSON "orderAction":
   - "none": sekadar tanya-jawab atau info pesanan belum cukup.
   - "draft": produk valid sudah dipilih dan sebagian/semua data pemesan sudah masuk (minta pelanggan cek ringkasan sebelum dicatat).
   - "confirm": HANYA jika pelanggan sudah setuju/mengonfirmasi pesanan (misal "ya catat", "oke pesan", "lanjut order") DAN semua data wajib lengkap (items valid pakai ID dari katalog, customerName, customerPhone minimal 6 digit, dan customerAddress untuk produk fisik/sewa).
4. Isi "notes" dengan ukuran baju, tanggal sewa, atau permintaan khusus jika disebutkan pelanggan.
5. Jangan pernah mengaku sudah mengirim pesan WhatsApp; sistem aplikasi yang otomatis mengirim notifikasi ke WhatsApp toko setelah orderAction="confirm" berhasil disimpan.`;
}

const CS_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    orderAction: { type: 'string', enum: ['none', 'draft', 'confirm'] },
    orderDraft: {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              productId: { type: 'string' },
              quantity: { type: 'integer' },
            },
            required: ['productId', 'quantity'],
          },
        },
        customerName: { type: 'string' },
        customerPhone: { type: 'string' },
        customerAddress: { type: 'string' },
        estimatedShipping: { type: 'integer' },
        notes: { type: 'string' },
      },
    },
  },
  required: ['reply', 'orderAction'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.post('/api/cs-chat', async (req: Request, res: Response) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Layanan AI CS belum aktif karena GEMINI_API_KEY belum tersedia di server.',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const message = String(body.message || '').trim().slice(0, 800);
      if (!message) {
        res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
        return;
      }

      const history = sanitizeHistory(body.history);
      const catalog = sanitizeCatalog(body.catalog);
      const storeInfo =
        body.storeInfo && typeof body.storeInfo === 'object'
          ? (body.storeInfo as StoreInfoInput)
          : {};

      const systemInstruction = buildSystemInstruction(catalog, storeInfo);
      const conversationInput = [
        ...history.map((turn) => ({
          type: (turn.role === 'model' ? 'model_output' : 'user_input') as 'user_input' | 'model_output',
          content: [{ type: 'text' as const, text: turn.text }],
        })),
        {
          type: 'user_input' as const,
          content: [{ type: 'text' as const, text: message }],
        },
      ];

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: conversationInput,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: CS_RESPONSE_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text || '';
      if (!rawText) {
        res.status(502).json({ error: 'Respon AI CS kosong. Coba kirim pesan lagi ya.' });
        return;
      }

      let parsed: {
        reply?: string;
        orderAction?: string;
        orderDraft?: RawOrderDraft;
      };
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.json({
          reply: rawText.slice(0, 1200),
          orderAction: 'none',
          orderDraft: null,
        });
        return;
      }

      const reply = String(parsed.reply || '').trim() || 'Maaf, bisa diulang pertanyaannya?';
      const rawAction = parsed.orderAction;
      const orderAction =
        rawAction === 'confirm' || rawAction === 'draft' ? rawAction : 'none';

      // Strictly sanitize orderDraft items against the real catalog IDs
      const catalogIds = new Set(catalog.map((c) => c.id));
      let cleanDraft: {
        items: { productId: string; quantity: number }[];
        customerName: string;
        customerPhone: string;
        customerAddress: string;
        estimatedShipping: number;
        notes: string;
      } | null = null;

      if (parsed.orderDraft && typeof parsed.orderDraft === 'object') {
        const items = Array.isArray(parsed.orderDraft.items)
          ? parsed.orderDraft.items
              .slice(0, 20)
              .map((it) => ({
                productId: String(it?.productId || '').trim(),
                quantity: Math.min(99, Math.max(1, Math.round(Number(it?.quantity || 1)))),
              }))
              .filter((it) => catalogIds.has(it.productId))
          : [];

        if (items.length > 0) {
          cleanDraft = {
            items,
            customerName: String(parsed.orderDraft.customerName || '').trim().slice(0, 120),
            customerPhone: String(parsed.orderDraft.customerPhone || '').trim().slice(0, 30),
            customerAddress: String(parsed.orderDraft.customerAddress || '').trim().slice(0, 500),
            estimatedShipping: Math.min(
              500000,
              Math.max(0, Math.round(Number(parsed.orderDraft.estimatedShipping || 0)))
            ),
            notes: String(parsed.orderDraft.notes || '').trim().slice(0, 400),
          };
        }
      }

      // Downgrade confirm to draft if any required data is missing
      let finalAction = orderAction;
      if (finalAction === 'confirm') {
        const phoneDigits = cleanDraft?.customerPhone.replace(/[^\d]/g, '') || '';
        const hasBasics =
          Boolean(cleanDraft && cleanDraft.items.length > 0) &&
          Boolean(cleanDraft?.customerName) &&
          phoneDigits.length >= 6;
        if (!hasBasics) {
          finalAction = cleanDraft ? 'draft' : 'none';
        }
      } else if (finalAction === 'draft' && !cleanDraft) {
        finalAction = 'none';
      }

      res.json({
        reply,
        orderAction: finalAction,
        orderDraft: cleanDraft,
      });
    } catch (err) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status?: unknown }).status === 'number'
          ? (err as { status: number }).status
          : 500;
      console.error('AI CS chat error status:', status);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: 'Maaf, asisten CS sedang sibuk atau koneksi ke AI terganggu. Coba lagi sebentar ya.',
      });
    }
  });

  app.post('/api/notify-wa', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const orderCode = String(body.orderCode || '').trim().toUpperCase();
      const customerName = String(body.customerName || '').trim().slice(0, 120);
      const customerPhone = String(body.customerPhone || '').trim().slice(0, 30);
      const customerAddress = String(body.customerAddress || '').trim().slice(0, 500);
      const notes = String(body.notes || '').trim().slice(0, 400);
      const storeName = String(body.storeName || 'Toko').trim().slice(0, 80);
      const totalAmount = Math.max(0, Math.round(Number(body.totalAmount || 0)));
      const estimatedShipping = Math.max(0, Math.round(Number(body.estimatedShipping || 0)));
      const rawItems = Array.isArray(body.items) ? body.items.slice(0, 20) : [];

      if (
        !/^BZ-[A-Z0-9]{6}$/.test(orderCode) ||
        !customerName ||
        !/^[0-9+\-\s()]{6,30}$/.test(customerPhone) ||
        rawItems.length === 0
      ) {
        res.status(400).json({
          sent: false,
          providerConfigured: Boolean(process.env.WA_WEBHOOK_URL?.trim()),
          reason: 'Data pesanan tidak valid untuk notifikasi WhatsApp.',
        });
        return;
      }

      const itemsList = rawItems
        .map((raw) => {
          const it = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
          const name = String(it.name || 'Produk').trim().slice(0, 120);
          const qty = Math.max(1, Math.round(Number(it.quantity || 1)));
          const price = Math.max(0, Math.round(Number(it.price || 0)));
          return `- ${name} (${qty}x) — ${formatRupiahServer(price * qty)}`;
        })
        .join('\n');

      const waLines = [
        `ORDER BARU DARI AI CS (${storeName})`,
        `Kode: ${orderCode}`,
        `Nama: ${customerName}`,
        `No. WA: ${customerPhone}`,
        customerAddress ? `Alamat: ${customerAddress}` : '',
        '',
        'Daftar Pesanan:',
        itemsList,
        '',
        `Total Produk: ${formatRupiahServer(totalAmount)}`,
        estimatedShipping > 0 ? `Estimasi Ongkir: ${formatRupiahServer(estimatedShipping)}` : '',
        notes ? `Catatan: ${notes}` : '',
      ].filter(Boolean);

      const message = waLines.join('\n');
      const webhookUrl = process.env.WA_WEBHOOK_URL?.trim() || '';
      const webhookToken = process.env.WA_WEBHOOK_TOKEN?.trim() || '';
      const targetPhone = normalizePhoneDigits(
        process.env.STORE_WA_NUMBER?.trim() || String(body.storeWhatsapp || '')
      );

      if (!webhookUrl) {
        res.json({
          sent: false,
          providerConfigured: false,
          reason: 'Webhook WA toko belum diatur di server (WA_WEBHOOK_URL).',
        });
        return;
      }

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(webhookUrl);
      } catch {
        res.json({
          sent: false,
          providerConfigured: false,
          reason: 'Format WA_WEBHOOK_URL tidak valid.',
        });
        return;
      }

      const isAllowedProtocol =
        parsedUrl.protocol === 'https:' ||
        (parsedUrl.protocol === 'http:' &&
          (parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1'));
      if (!isAllowedProtocol) {
        res.json({
          sent: false,
          providerConfigured: false,
          reason: 'WA_WEBHOOK_URL wajib menggunakan HTTPS.',
        });
        return;
      }

      const isFonnte = parsedUrl.hostname.toLowerCase().includes('fonnte.com');
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (webhookToken) {
        headers.Authorization = isFonnte ? webhookToken : `Bearer ${webhookToken}`;
      }

      const payload = isFonnte
        ? {
            target: targetPhone,
            message,
          }
        : {
            event: 'new_ai_order',
            orderCode,
            to: targetPhone,
            message,
            totalAmount,
            itemCount: rawItems.length,
          };

      const upstream = await fetch(parsedUrl.toString(), {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      });

      if (!upstream.ok) {
        res.json({
          sent: false,
          providerConfigured: true,
          reason: 'Webhook WhatsApp mengembalikan respon gagal.',
        });
        return;
      }

      if (isFonnte) {
        const fonnteData = (await upstream.json().catch(() => null)) as { status?: boolean } | null;
        if (fonnteData && fonnteData.status === false) {
          res.json({
            sent: false,
            providerConfigured: true,
            reason: 'Gateway WhatsApp menolak pengiriman pesan.',
          });
          return;
        }
      }

      res.json({
        sent: true,
        providerConfigured: true,
      });
    } catch {
      res.json({
        sent: false,
        providerConfigured: Boolean(process.env.WA_WEBHOOK_URL?.trim()),
        reason: 'Gagal menghubungi webhook WhatsApp toko.',
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    // Keep Vite style helpers working while skipping the dead HMR WebSocket connect in middleware mode
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const transformed = await vite.transformRequest('/@vite/client');
        if (!transformed) {
          next();
          return;
        }
        const code = transformed.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR disabled in middleware mode */'
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          )
          .replace(
            'else throw new SendBeforeConnectError("invoke was called before connect");',
            'else return undefined;'
          );
        res.setHeader('Content-Type', 'application/javascript');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(code);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (
            filePath.endsWith('index.html') ||
            filePath.endsWith('sw.js') ||
            filePath.endsWith('registerSW.js') ||
            filePath.endsWith('manifest.webmanifest')
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);
  });
}

void startServer();
