'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  Send,
  Loader2,
  ShoppingCart,
  ChefHat,
  Wallet,
  Repeat,
  ListChecks,
  Trash2,
  AlertCircle,
  Bot,
  User as UserIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, formatBDT, getEffectivePrice } from '@/lib/api';
import { useCart } from '@/components/cart/CartContext';
import { extractArray } from '@/lib/dashboard-helpers';
import type { Product } from '@/types';

const AI_CHAT_ENDPOINT = '/ai/chat';
const AI_RECIPE_ENDPOINT = '/ai/recipe-ingredients';

type AssistantMode = 'chat' | 'recipe' | 'list' | 'budget' | 'substitute';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode?: AssistantMode;
  products?: Product[];
  isError?: boolean;
  needsLogin?: boolean;
}

const MODE_OPTIONS: {
  id: AssistantMode;
  label: string;
  icon: typeof ChefHat;
  placeholder: string;
}[] = [
  {
    id: 'chat',
    label: 'General Chat',
    icon: Bot,
    placeholder: 'Ask anything about groceries, prices, or say hi...',
  },
  {
    id: 'recipe',
    label: 'Meal Ingredients',
    icon: ChefHat,
    placeholder: 'Type a dish name, e.g. Beef tehari or Chicken biryani',
  },
  {
    id: 'list',
    label: 'Weekly List',
    icon: ListChecks,
    placeholder: 'e.g. Healthy 7-day grocery list for 2 adults',
  },
  {
    id: 'budget',
    label: 'Budget Basket',
    icon: Wallet,
    placeholder: 'e.g. Essentials under ৳1,500 for one week',
  },
  {
    id: 'substitute',
    label: 'Substitutes',
    icon: Repeat,
    placeholder: 'e.g. Best substitute if heavy cream or spinach is out of stock',
  },
];

const QUICK_PROMPTS: { mode: AssistantMode; text: string }[] = [
  { mode: 'recipe', text: 'Beef tehari' },
  { mode: 'list', text: 'Weekly balanced grocery list for a small family' },
  { mode: 'budget', text: 'High-protein grocery basket under ৳1,000' },
  { mode: 'substitute', text: 'Substitute for ghee in traditional cooking' },
];

function extractAiText(payload: unknown): string {
  if (typeof payload === 'string') return payload;
  if (!payload || typeof payload !== 'object') return '';

  const obj = payload as Record<string, unknown>;
  const directKeys = [
    'reply',
    'response',
    'answer',
    'text',
    'message',
    'content',
    'result',
    'output',
  ];

  for (const key of directKeys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim()) return val.trim();
  }

  if (obj.recipe && typeof obj.recipe === 'object') {
    const r = obj.recipe as Record<string, unknown>;
    const parts: string[] = [];
    const heading =
      typeof r.dish === 'string' && r.dish.trim()
        ? r.dish.trim()
        : typeof r.title === 'string'
          ? r.title.trim()
          : '';

    if (heading) {
      parts.push(
        typeof r.servings === 'number'
          ? `${heading} (Serves ${r.servings})`
          : heading
      );
    }

    if (typeof r.summary === 'string' && r.summary.trim()) {
      parts.push(r.summary.trim());
    }

    if (Array.isArray(r.ingredients) && r.ingredients.length > 0) {
      const lines = r.ingredients.map((item) => {
        if (typeof item === 'string') return `- ${item}`;
        if (item && typeof item === 'object') {
          const i = item as Record<string, unknown>;
          const name = typeof i.name === 'string' ? i.name.trim() : '';
          const qty = typeof i.quantity === 'string' ? i.quantity.trim() : '';
          if (name) return `- ${name}${qty ? ` (${qty})` : ''}`;
        }
        return `- ${JSON.stringify(item)}`;
      });
      parts.push(`Ingredients:\n${lines.join('\n')}`);
    }

    if (Array.isArray(r.steps) && r.steps.length > 0) {
      parts.push(
        `Steps:\n${r.steps
          .map(
            (step, i) =>
              `${i + 1}. ${typeof step === 'string' ? step : JSON.stringify(step)}`
          )
          .join('\n')}`
      );
    }

    if (parts.length > 0) return parts.join('\n\n');
  }

  if (obj.data) return extractAiText(obj.data);
  return '';
}

export default function RecipesAssistantPage() {
  const { addToCart } = useCart();
  const [mode, setMode] = useState<AssistantMode>('chat');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Hi! I am GreenBasket AI Assistant powered by Google Gemini. Chat with me in Bangla, Banglish, or English—or pick Meal Ingredients to match a dish with store products.',
    },
  ]);

  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const activeModeMeta =
    MODE_OPTIONS.find((item) => item.id === mode) || MODE_OPTIONS[0];

  const sendPrompt = async (textToSend: string, targetMode: AssistantMode) => {
    const cleaned = textToSend.trim();
    if (!cleaned || loading) return;

    const history = messages
      .filter(
        (m) => m.id !== 'welcome' && m.id !== 'welcome-reset' && !m.isError
      )
      .slice(-10)
      .map((m) => ({
        role: m.role === 'user' ? ('user' as const) : ('model' as const),
        text: m.content.slice(0, 1000),
      }));

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: cleaned,
      mode: targetMode,
    };

    setMessages((prev) => [...prev, userMsg]);
    setPrompt('');
    setLoading(true);

    const isRecipe = targetMode === 'recipe';
    const endpoint = isRecipe ? AI_RECIPE_ENDPOINT : AI_CHAT_ENDPOINT;
    const requestBody = isRecipe
      ? { dish: cleaned.slice(0, 120), servings: 4 }
      : { message: cleaned.slice(0, 1000), history };

    try {
      const res = await apiFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      const replyText = extractAiText(res);
      const suggestedProducts = extractArray<Product>(res, [
        'products',
        'suggestedProducts',
        'recommendations',
        'matchedProducts',
      ]);

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content:
            replyText ||
            'I received a response, but could not format the text summary.',
          products: suggestedProducts,
        },
      ]);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Could not reach the Gemini AI assistant.';
      const needsLogin = /401|unauthoriz|login|sign in/i.test(message);

      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: needsLogin
            ? 'Please log in first to use the AI Grocery Assistant.'
            : message,
          isError: true,
          needsLogin,
        },
      ]);
      toast.error(needsLogin ? 'Please sign in first.' : 'AI request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    sendPrompt(prompt, mode);
  };

  const handleReset = () => {
    setMessages([
      {
        id: 'welcome-reset',
        role: 'assistant',
        content:
          'Chat cleared! Ask me anything about groceries, or switch to Meal Ingredients for a recipe list.',
      },
    ]);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col items-start justify-between gap-4 rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-800 p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-semibold text-emerald-200">
            <Sparkles className="h-3.5 w-3.5" />
            Google Gemini AI Assistant
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Smart Grocery &amp; Recipe Planner
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-emerald-100/90">
            Turn recipes into ingredient lists, plan weekly groceries by budget,
            and discover smart substitutes instantly.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-800/50 px-4 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-700/70"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Clear Chat
        </button>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {MODE_OPTIONS.map((item) => {
          const Icon = item.icon;
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                active
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                  : 'border-gray-200 bg-white text-gray-700 hover:border-emerald-300 hover:text-emerald-700'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="mt-5 flex min-h-[420px] flex-col overflow-hidden rounded-3xl border border-gray-200/80 bg-white shadow-sm">
        <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${
                msg.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              {msg.role === 'assistant' && (
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    msg.isError
                      ? 'bg-red-100 text-red-600'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {msg.isError ? (
                    <AlertCircle className="h-5 w-5" />
                  ) : (
                    <Bot className="h-5 w-5" />
                  )}
                </span>
              )}

              <div
                className={`max-w-[85%] space-y-3 rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-emerald-600 text-white'
                    : msg.isError
                      ? 'border border-red-200 bg-red-50 text-red-800'
                      : 'border border-gray-200 bg-gray-50 text-gray-800'
                }`}
              >
                <p className="whitespace-pre-wrap">{msg.content}</p>

                {msg.needsLogin && (
                  <Link
                    href="/login?redirect=%2Frecipes"
                    className="inline-flex rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Go to Login
                  </Link>
                )}

                {msg.products && msg.products.length > 0 && (
                  <div className="space-y-2 border-t border-gray-200 pt-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                      Matching Store Products
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {msg.products.map((product) => {
                        const effective = getEffectivePrice(
                          Number(product.price) || 0,
                          Number(product.discountPrice) || 0
                        );
                        return (
                          <div
                            key={product._id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white p-2.5"
                          >
                            <div className="min-w-0">
                              <Link
                                href={`/products/${product._id}`}
                                className="block truncate text-xs font-semibold text-gray-900 hover:text-emerald-700"
                              >
                                {product.title}
                              </Link>
                              <p className="text-xs font-bold text-emerald-700">
                                {formatBDT(effective)}
                                {product.unit ? ` / ${product.unit}` : ''}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={(product.stock ?? 0) <= 0}
                              onClick={() => addToCart(product, 1)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-700 disabled:bg-gray-300"
                            >
                              <ShoppingCart className="h-3 w-3" />
                              Add
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {msg.role === 'user' && (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                  <UserIcon className="h-5 w-5" />
                </span>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-3 text-sm text-gray-500">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <Loader2 className="h-5 w-5 animate-spin" />
              </span>
              <span>Gemini AI is preparing your grocery suggestions...</span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <div className="border-t border-gray-200 bg-gray-50/70 p-4">
          <div className="mb-3 flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q.text}
                type="button"
                disabled={loading}
                onClick={() => {
                  setMode(q.mode);
                  sendPrompt(q.text, q.mode);
                }}
                className="rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-medium text-emerald-800 transition hover:bg-emerald-50 disabled:opacity-50"
              >
                {q.text}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={activeModeMeta.placeholder}
              disabled={loading}
              className="flex-1 rounded-full border border-gray-200 bg-white px-5 py-3 text-sm text-gray-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
            <button
              type="submit"
              disabled={loading || !prompt.trim()}
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">Ask AI</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}