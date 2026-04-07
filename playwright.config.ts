import "dotenv/config";

export const CONFIG = {
  // Website URL
  siteUrl: "https://aiwsb.lkksoftdev.com/login",

  email: process.env.EMAIL ?? "",
  password: process.env.PASSWORD ?? "",

  apiKey: process.env.API_KEY ?? "",
  apiUrl: "https://api.siliconflow.com/v1/chat/completions",
  model: "zai-org/GLM-5V-Turbo",

  // Browser settings
  headless: false,
  slowMo: 50,
};
