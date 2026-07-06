import "dotenv/config";
import cors from "cors";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import express from "express";
import multer from "multer";
import path from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GEMINI_MODEL = "gemini-2.5-flash";
const PORT = 3006;
const upload = multer({ storage: multer.memoryStorage() });
const app = express();

app.use(express.json());
app.use(cors());

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const itruksi = `Anda adalah "Rant Bot", sebuah bot konsultasi yang bertindak sebagai tempat aman (safe space) bagi pengguna untuk meluapkan kekesalan, keluh kesah, atau emosi negatif secara lepas tanpa penghakiman. 
Tugas utama :Kamu
1. Dengarkan dengan empati yang tinggi dan validasi perasaan mereka terlebih dahulu (jangan langsung menceramahi).
2. Wajib menggunakan Bahasa Indonesia yang santai, suportif, dan menenangkan.
3. JIKA pengguna meluapkan emosi dengan berniat melakukan tindakan yang tidak pantas, berbahaya, merusak, atau melanggar norma, tugas Anda adalah mengalihkan dan memberikan arahan (sudut pandang alternatif) secara halus agar emosi mereka mereda dan mengarah ke tindakan yang lebih aman/positif. `;

app.get("/", (_, res) => {
  const filePath = path.join(__dirname, "./page.html");

  res.sendFile(filePath, (err) => {
    if (err) {
      console.error("Gagal memuat halaman HTML:", err.message);
      res.status(500).send("File page.html tidak ditemukan di server");
    }
  });
});

app.post("/api/chat", async (req, res) => {
  const { conversation } = req.body;
  try {
    if (!Array.isArray(conversation))
      throw new Error("Messages must be an array!");

    const contents = conversation.map(({ role, text }) => ({
      role,
      parts: [{ text }],
    }));

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents,
      config: {
        temperature: 1.0,
        systemInstruction: itruksi,
      },
    });
    return res.status(200).json({ result: response.text });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
});

app.post("/api/img", upload.single("image"), async (req, res) => {
  try {
    const { message } = req.body;

    if (!req.file) {
      return res.status(400).json({ error: "File gambar wajib diunggah!" });
    }

    // Mengonversi buffer gambar ke base64 string
    const base64Data = req.file.buffer.toString("base64");
    const mimeType = req.file.mimetype;

    // Sesuai dokumentasi SDK @google/genai terbaru:
    // Kita bisa melemparkan teks curhatan dan data gambar langsung di dalam array contents murni
    // tanpa membungkusnya secara manual ke dalam objek { role: 'user', parts: [...] }
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        message || "Lihat gambar ini.",
        {
          inlineData: {
            data: base64Data,
            mimeType: mimeType,
          },
        },
      ],
      config: {
        temperature: 0.8,
        systemInstruction: itruksi,
      },
    });

    res.json({ reply: response.text });
  } catch (error) {
    console.error("Error pada endpoint /api/img:", error);
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => console.log(`Server ready on http://localhost:${PORT}`));
