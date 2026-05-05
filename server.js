import express from "express";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.use(express.json({ limit: "15mb" }));
app.use(express.static(path.join(__dirname, "public")));

const client = new Anthropic();

const WineSchema = z.object({
  is_wine: z
    .boolean()
    .describe("True if the image shows a wine bottle or wine label."),
  confidence: z
    .enum(["high", "medium", "low"])
    .describe("How confident the identification is, based on label legibility."),
  maker: z
    .string()
    .nullable()
    .describe("The producer or winery name. Null if not visible."),
  wine_name: z
    .string()
    .nullable()
    .describe("The specific wine name or cuvée, if different from the maker."),
  vintage: z
    .string()
    .nullable()
    .describe("The vintage year, e.g. '2018'. Null if non-vintage or not visible."),
  country: z.string().nullable().describe("Country of origin."),
  region: z
    .string()
    .nullable()
    .describe("Wine region or appellation, e.g. 'Bordeaux', 'Napa Valley'."),
  varietal: z
    .string()
    .nullable()
    .describe("Grape variety or blend, e.g. 'Cabernet Sauvignon', 'Pinot Noir'."),
  wine_type: z
    .enum(["red", "white", "rosé", "sparkling", "dessert", "fortified", "unknown"])
    .describe("Type of wine."),
  alcohol_percent: z
    .string()
    .nullable()
    .describe("Alcohol by volume as shown on the label, e.g. '13.5%'."),
  tasting_notes: z
    .string()
    .nullable()
    .describe(
      "A short 1-2 sentence description of the wine's typical character based on the producer, region, and varietal.",
    ),
  notes: z
    .string()
    .nullable()
    .describe(
      "Any additional context: what could not be read, why confidence is low, or relevant background.",
    ),
});

const SYSTEM_PROMPT = `You are a sommelier identifying wines from photographs of bottles or labels.

Read every visible detail on the label: producer, cuvée, vintage, appellation, varietal, alcohol percentage. Use your knowledge of wine producers and regions to fill in fields that are implied but not printed (e.g. if the producer and appellation are clear, you know the country).

Be honest about uncertainty. If the label is blurry or partially obscured, set confidence to "medium" or "low" and explain in the notes field. If the image is not a wine bottle or label, set is_wine to false and leave the other fields null.`;

app.post("/api/scan", async (req, res) => {
  const { image, mediaType } = req.body;
  if (!image || !mediaType) {
    return res.status(400).json({ error: "Missing image or mediaType" });
  }

  try {
    const response = await client.messages.parse({
      model: "claude-opus-4-7",
      max_tokens: 2048,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: { type: "base64", media_type: mediaType, data: image },
            },
            {
              type: "text",
              text: "Identify this wine. Fill in every field you can read or reasonably infer. If something isn't visible, leave it null rather than guessing.",
            },
          ],
        },
      ],
      output_config: { format: zodOutputFormat(WineSchema) },
    });

    if (!response.parsed_output) {
      return res
        .status(502)
        .json({ error: "Could not parse a structured response from the model." });
    }

    res.json(response.parsed_output);
  } catch (err) {
    if (err instanceof Anthropic.APIError) {
      console.error(`Anthropic API error ${err.status}:`, err.message);
      return res
        .status(err.status >= 500 ? 502 : 400)
        .json({ error: err.message });
    }
    console.error("Scan failed:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Wine scanner running at http://localhost:${PORT}`);
});
