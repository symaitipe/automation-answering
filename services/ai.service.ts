import { CONFIG } from "../playwright.config";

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

  async getAnswer(question: string, charLimit: number): Promise<string> {
    const maxRetries = 3;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const result = await this.callAPI(question, charLimit);
        if (result) return result;
        console.warn(`[AIService] Attempt ${attempt} returned empty response.`);
      } catch (err) {
        console.error(`[AIService] Attempt ${attempt} threw error:`, err);
      }

      if (attempt < maxRetries) {
        console.log(`[AIService] Retrying in 4s... (${attempt}/${maxRetries})`);
        await this.sleep(4000);
      }
    }

    console.error(
      `[AIService] All ${maxRetries} attempts failed for: ${question}`,
    );
    return "N/A";
  }

  private async callAPI(
    question: string,
    charLimit: number,
  ): Promise<string | null> {
    const safeLimit = Math.floor(charLimit * 0.85);

    // Reasoning models need extra tokens to think before answering
    const maxTokens = Math.max(800, Math.ceil(charLimit / 3) + 600);

    console.log(
      `[AIService] Calling API | charLimit: ${charLimit} | safeLimit: ${safeLimit} | maxTokens: ${maxTokens}`,
    );

    const messages: Message[] = [
      { role: "system", content: this.systemPrompt },
      ...this.conversationHistory,
      {
        role: "user",
        content: `${question}\n\nCRITICAL: Your answer must not exceed ${safeLimit} characters. Count carefully.`,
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
        max_tokens: maxTokens,
        temperature: 0.9,
        top_p: 0.9,
        messages,
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      console.error(`[AIService] HTTP ${response.status} — ${body}`);
      return null;
    }

    const data = await response.json();

    const choice = data.choices?.[0];
    if (!choice) {
      console.error(`[AIService] No choices in response:`, data);
      return null;
    }

    // This model is a reasoning model — actual answer is in content, thinking is in reasoning_content
    let answer: string = choice.message?.content?.trim() ?? "";

    if (!answer) {
      console.error(
        `[AIService] Empty answer — model ran out of tokens during reasoning. Try increasing maxTokens.`,
      );
      return null;
    }

    // if (answer.length > charLimit) {
    //   console.log(`[AIService] Trimmed ${answer.length} → ${charLimit} chars.`);
    //   answer = answer.substring(0, charLimit - 3) + "...";
    // }

    if (answer.length > charLimit) {
      console.log(
        `[AIService] Answer too long (${answer.length} chars), asking AI to shorten...`,
      );
      answer =
        (await this.shortenAnswer(answer, charLimit)) ??
        answer.substring(0, charLimit - 3) + "...";
    }

    console.log(`[AIService] Answer (${answer.length} chars): ${answer}`);

    this.conversationHistory.push({ role: "user", content: question });
    this.conversationHistory.push({ role: "assistant", content: answer });

    return answer;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async shortenAnswer(
    answer: string,
    charLimit: number,
  ): Promise<string | null> {
    const safeLimit = Math.floor(charLimit * 0.85);

    const response = await fetch(CONFIG.apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${CONFIG.apiKey}`,
      },
      body: JSON.stringify({
        model: CONFIG.model,
        max_tokens: 800,
        temperature: 0.5,
        messages: [
          {
            role: "user",
            content: `Shorten this text to under ${safeLimit} characters while keeping the core meaning. Return only the shortened text, nothing else:\n\n${answer}`,
          },
        ],
      }),
    });

    if (!response.ok) return null;

    const data = await response.json();
    const shortened = data.choices?.[0]?.message?.content?.trim() ?? "";
    return shortened.length > 0 && shortened.length <= charLimit
      ? shortened
      : null;
  }
}
