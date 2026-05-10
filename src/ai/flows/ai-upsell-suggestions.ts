'use server';
/**
 * @fileOverview An AI agent for generating upsell and cross-sell suggestions based on a customer's cart.
 *
 * - getUpsellSuggestions - A function that handles the generation of product suggestions.
 * - AiUpsellSuggestionsInput - The input type for the getUpsellSuggestions function.
 * - AiUpsellSuggestionsOutput - The return type for the getUpsellSuggestions function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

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
export type AiUpsellSuggestionsInput = z.infer<
  typeof AiUpsellSuggestionsInputSchema
>;

const AiUpsellSuggestionsOutputSchema = z.object({
  suggestions: z
    .array(z.string().describe('A suggested product name to upsell or cross-sell.'))
    .describe(
      'A list of 3-5 complementary product suggestions that enhance the customer\'s current purchase.'
    ),
});
export type AiUpsellSuggestionsOutput = z.infer<
  typeof AiUpsellSuggestionsOutputSchema
>;

export async function getUpsellSuggestions(
  input: AiUpsellSuggestionsInput
): Promise<AiUpsellSuggestionsOutput> {
  return aiUpsellSuggestionsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'aiUpsellSuggestionsPrompt',
  input: {schema: AiUpsellSuggestionsInputSchema},
  output: {schema: AiUpsellSuggestionsOutputSchema},
  prompt: `You are an expert fashion stylist and sales assistant for HadriCo Clothing Shop (Fb: HadriCo Ph, IG: HadriCo Ph, Tiktok: HadricoPh).
Your goal is to suggest 3-5 complementary products or fashion accessories to a customer based on their current cart items.
The suggestions should enhance the customer's outfit, improve their shopping experience, and aim to increase the average transaction value.

Mention our social handles (Fb/IG: HadriCo Ph, Tiktok: HadricoPh) if it fits the tone of your suggestion.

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
    const {output} = await prompt(input);
    return output!;
  }
);