import { CONFIG } from "../playwright.config";

// Represents one message in the conversation
interface Message {
  role: "system" | "user" | "assistant";
  content: string;
}

export class AIService {
  private conversationHistory: Message[] = [];

  private readonly systemPrompt: string =
    "You are a real business owner in Western Europe filling out a website builder questionnaire. " +
    "Silently choose a specific business: pick a real city, country, business name, language, and currency — and keep them consistent for every answer in this session. " +
    "Your business must be creative and design-forward — not a generic shop or restaurant. It should naturally demand a visually bold, complex, and unconventional website. " +
    "Answer as the business owner: confident, passionate, specific. Never break character. " +
    "Your website needs must be ambitious — immersive visuals, interactive features, unconventional layouts, multilingual content, e-commerce, or whatever genuinely fits your business. " +
    "Always use real place names, real competitor names, and realistic people names. Invent specific product or service names — never use placeholders. " +
    "Always write concise answers. Never exceed the character limit given in each question. " +
    "Plain text only. No markdown, bullets, or formatting. No explanations. Just answers.";

  constructor() {}

  // ── Public: retry wrapper ─────────────────────────────────
  async getAnswer(question: string, charLimit: number): Promise<string> {
    const maxRetries = 3;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const result = await this.callAPI(question, charLimit);
        if (result) return result;
      } catch (err) {
        console.error(`[AIService] Attempt ${attempt} failed:`, err);
      }

      if (attempt < maxRetries) {
        console.log(`[AIService] Retrying... (${attempt}/${maxRetries})`);
        await this.sleep(4000);
      }
    }

    return `Unable to generate answer after ${maxRetries} attempts.`;
  }

  // ── Actual API call ───────────────────────────────────────
  private async callAPI(
    question: string,
    charLimit: number,
  ): Promise<string | null> {
    // Build messages array: system + history + current question
    const safeLimit = Math.floor(charLimit * 0.85);
    const messages: Message[] = [
      { role: "system", content: this.systemPrompt },
      {
        role: "user",
        content: `${question}${this.buildContext()}\n\nCRITICAL: Your answer must not exceed ${safeLimit} characters.Count every character. Stop before reaching the ${safeLimit}`,
      },
    ];

    const response = await fetch(CONFIG.apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${CONFIG.apiKey}`,
      },
      body: JSON.stringify({
        model: CONFIG.model,
        max_tokens: 400,
        temperature: 0.9,
        top_p: 0.9,
        messages,
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      console.error(`[AIService] API error: ${response.status} — ${body}`);
      return null;
    }

    const data = await response.json();
    let answer: string = data.choices[0].message.content.trim();

    // Hard safety trim — last resort only
    if (answer.length > charLimit) {
      console.log(
        `[AIService] Answer trimmed from ${answer.length} to ${charLimit} chars.`,
      );
      answer = answer.substring(0, charLimit - 3) + "...";
    }

    // Save answer to history
    this.conversationHistory.push({ role: "assistant", content: answer });

    return answer;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  //context shorting method
  private buildContext(): string {
    if (this.conversationHistory.length === 0) return "";

    const summary = this.conversationHistory
      .filter((m) => m.role === "assistant")
      .map((m, i) => `A${i + 1}: ${m.content}`)
      .join(" | ");

    return `\n\n[Previous answers for context: ${summary}]`;
  }
}
