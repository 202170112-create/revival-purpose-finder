import { streamResponse, type OpenAIAstraResponsesFields } from '@lovable.dev/ai-gateway';

/** Preserve the imported model and request, consuming its stream without a timer or automatic replay. */
export async function collectAiResponse(payload: OpenAIAstraResponsesFields & { model: 'openai/gpt-6-astra' }): Promise<string> {
  const stream = await streamResponse(payload);
  let text = '';
  for await (const event of stream) {
    if (event.type === 'response.output_text.delta') text += event.delta;
    else if (event.type === 'response.refusal.delta') throw new Error('تعذّر إكمال هذا الطلب.');
  }
  if (!text.trim()) throw new Error('لم تُرجع خدمة التحليل نتيجة.');
  return text;
}
