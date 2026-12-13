'use server';
/**
 * @fileOverview An AI agent for generating upsell and cross-sell suggestions based on a customer's cart.
 * Falls back cleanly to deterministic style pairing suggestions when GEMINI_API_KEY is not configured.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const AiUpsellSuggestionsInputSchema = z.object({
  cartItems: z
    .array(
      z.object({
        productName: z.string().describe('The name of the product in the cart.'),
        productCategory: z
          .string()
          .optional()
          .describe('The category of the product (e.g., "Tops", "Bottoms", "Accessories").'),
      })
    )
    .describe('A list of items currently in the customer\'s shopping cart.'),
});
export type AiUpsellSuggestionsInput = z.infer<typeof AiUpsellSuggestionsInputSchema>;

const AiUpsellSuggestionsOutputSchema = z.object({
  suggestions: z
    .array(z.string().describe('A suggested product name or pairing idea to upsell or cross-sell.'))
    .describe('A list of 3-5 complementary product suggestions that enhance the customer\'s current purchase.'),
});
export type AiUpsellSuggestionsOutput = z.infer<typeof AiUpsellSuggestionsOutputSchema>;

function buildFallbackSuggestions(input: AiUpsellSuggestionsInput): AiUpsellSuggestionsOutput {
  const categories = new Set(
    input.cartItems.map((i) => (i.productCategory || '').toLowerCase())
  );
  const suggestions: string[] = [];

  if (categories.has('tops') && !categories.has('bottoms')) {
    suggestions.push('Pleated Tailored Trousers', 'Relaxed Wide-Leg Denim');
  }
  if ((categories.has('tops') || categories.has('bottoms')) && !categories.has('outerwear')) {
    suggestions.push('Boxy Structured Overshirt', 'Heavyweight Fleece Zip Hoodie');
  }
  if (!categories.has('accessories')) {
    suggestions.push('HadriCo Minimalist Twill Cap', 'Canvas Studio Tote Bag');
  }
  if (!categories.has('footwear')) {
    suggestions.push('Low-Top Leather Court Sneakers');
  }

  return {
    suggestions: Array.from(new Set(suggestions)).slice(0, 4),
  };
}

export async function getUpsellSuggestions(
  input: AiUpsellSuggestionsInput
): Promise<AiUpsellSuggestionsOutput> {
  const hasApiKey = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_API_KEY);
  if (!hasApiKey || input.cartItems.length === 0) {
    return buildFallbackSuggestions(input);
  }

  try {
    return await aiUpsellSuggestionsFlow(input);
  } catch {
    return buildFallbackSuggestions(input);
  }
}

const prompt = ai.definePrompt({
  name: 'aiUpsellSuggestionsPrompt',
  input: { schema: AiUpsellSuggestionsInputSchema },
  output: { schema: AiUpsellSuggestionsOutputSchema },
  prompt: `You are an expert fashion stylist and sales assistant for HadriCo Clothing Ph.
Your goal is to suggest 3-5 complementary products or fashion accessories to a customer based on their current cart items.
The suggestions should enhance the customer's outfit and align with a minimalist streetwear and contemporary fashion brand.

Here are the items currently in the customer's cart:

{{#each cartItems}}- Product: {{{productName}}}{{#if productCategory}}, Category: {{{productCategory}}}{{/if}}
{{/each}}

Based on these items, what 3-5 relevant and appealing products would you suggest to the customer?`,
});

const aiUpsellSuggestionsFlow = ai.defineFlow(
  {
    name: 'aiUpsellSuggestionsFlow',
    inputSchema: AiUpsellSuggestionsInputSchema,
    outputSchema: AiUpsellSuggestionsOutputSchema,
  },
  async (input) => {
    const { output } = await prompt(input);
    return output!;
  }
);
