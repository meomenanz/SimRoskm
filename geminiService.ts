
import { GoogleGenAI, Type } from "@google/genai";
import { AppData } from "./types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const MOCK_APPS_LOCAL: AppData[] = [
  {
    name: "YouTube",
    category: "Видеохостинг",
    pros: ["Миллиарды пользователей по всему миру", "Лучшая платформа для обучения", "Доступ к мировой музыке"],
    cons: ["Американская корпорация Google", "Невозможность полной модерации комментариев", "Навязывание западных алгоритмов"],
    reason: "Обнаружен контент, не соответствующий традиционным ценностям (котики слишком милые).",
    isActuallySafe: false
  },
  {
    name: "VK",
    category: "Соцсеть",
    pros: ["Самый популярный сервис в РФ", "Удобные новости", "Бесплатная музыка"],
    cons: ["Много рекламы", "Дизайн на любителя"],
    reason: "Отечественный оплот общения.",
    isActuallySafe: true
  }
];

export async function generateAppToJudge(): Promise<AppData> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: "Сгенерируй случайное популярное реальное приложение или игру для симулятора Роскомнадзора. Укажи категорию (Игра, Соцсеть, Мессенджер, Видеосервис и т.д.). Плюсы (pros) должны быть реальными достоинствами: популярность, польза. Минусы (cons) должны быть в стиле цензора: иностранный бренд, отсутствие контроля, чуждые ценности. Причина блокировки (reason) должна быть шуточной. Если приложение российское или дружественное, поставь isActuallySafe: true, иначе false. Верни JSON.",
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            category: { type: Type.STRING },
            pros: { type: Type.ARRAY, items: { type: Type.STRING } },
            cons: { type: Type.ARRAY, items: { type: Type.STRING } },
            reason: { type: Type.STRING },
            isActuallySafe: { type: Type.BOOLEAN }
          },
          required: ["name", "category", "pros", "cons", "reason", "isActuallySafe"]
        }
      }
    });

    const data = JSON.parse(response.text.trim());
    return data as AppData;
  } catch (error) {
    console.error("Gemini Error, using local mock:", error);
    return MOCK_APPS_LOCAL[Math.floor(Math.random() * MOCK_APPS_LOCAL.length)];
  }
}
