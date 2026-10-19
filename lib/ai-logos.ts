import type { StaticImageData } from "next/image";
import anthropic from "@lobehub/icons-static-svg/icons/anthropic.svg";
import gemini from "@lobehub/icons-static-svg/icons/gemini.svg";
import groq from "@lobehub/icons-static-svg/icons/groq.svg";
import openai from "@lobehub/icons-static-svg/icons/openai.svg";
import openrouter from "@lobehub/icons-static-svg/icons/openrouter.svg";

// Turbopack hands SVG imports over as URL strings, though the type says image object.
const url = (icon: StaticImageData | string) => typeof icon === "string" ? icon : icon.src;

/** LobeHub's monochrome marks for the AI services Pandora supports, as URLs for a CSS mask. */
export const AI_LOGOS = { Gemini: url(gemini), Groq: url(groq), OpenAI: url(openai), Anthropic: url(anthropic), OpenRouter: url(openrouter) };
