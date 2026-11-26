import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SettingsService } from '@modules/settings/settings.service';

export const AI_PROVIDERS = Symbol('AI_PROVIDERS');

export interface AiEvaluationInput {
  rubric: string;
  modelAnswer: string;
  candidateAnswer: string;
}

export interface AiProvider {
  readonly name: string;
  isConfigured?(): boolean;
  evaluate(
    input: AiEvaluationInput,
    jsonSchema: Record<string, unknown>,
  ): Promise<{ raw: unknown; modelTag: string }>;
}

@Injectable()
export class OllamaProvider implements AiProvider {
  readonly name = 'ollama';

  constructor(
    private readonly configService: ConfigService,
    private readonly settingsService: SettingsService,
  ) {}

  async evaluate(
    input: AiEvaluationInput,
    jsonSchema: Record<string, unknown>,
  ): Promise<{ raw: unknown; modelTag: string }> {
    const baseUrl = this.configService.get<string>(
      'OLLAMA_URL',
      'http://localhost:11434',
    );
    const model =
      (await this.settingsService.getValue('OLLAMA_MODEL')) ?? 'qwen3:4b';

    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        format: jsonSchema,
        messages: [
          {
            role: 'system',
            content:
              'Evaluate the accounting candidate answer strictly against the rubric and model answer. Every observation MUST include an exact evidenceQuote from candidateAnswer. Return valid JSON only.',
          },
          { role: 'user', content: JSON.stringify(input) },
        ],
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      throw new Error(`Ollama returned ${res.status}`);
    }

    const data = (await res.json()) as { message?: { content?: string } };
    const content = data.message?.content ?? '{}';
    return { raw: JSON.parse(content) as unknown, modelTag: model };
  }
}

@Injectable()
export class GroqProvider implements AiProvider {
  readonly name = 'groq';

  constructor(private readonly configService: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(this.configService.get<string>('GROQ_API_KEY', ''));
  }

  async evaluate(
    input: AiEvaluationInput,
    _jsonSchema: Record<string, unknown>,
  ): Promise<{ raw: unknown; modelTag: string }> {
    const apiKey = this.configService.get<string>('GROQ_API_KEY', '');
    if (!apiKey) {
      throw new Error('GROQ_API_KEY not configured');
    }
    const model = this.configService.get<string>('GROQ_MODEL', 'openai/gpt-oss-120b');
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Evaluate the accounting answer against rubric and modelAnswer. Include exact evidenceQuote on every observation. Return JSON matching the evaluation schema.',
          },
          { role: 'user', content: JSON.stringify(input) },
        ],
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      throw new Error(`Groq returned ${res.status}`);
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content ?? '{}';
    return { raw: JSON.parse(content) as unknown, modelTag: model };
  }
}

@Injectable()
export class CloudflareProvider implements AiProvider {
  readonly name = 'cloudflare';

  constructor(private readonly configService: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(
      this.configService.get<string>('CLOUDFLARE_ACCOUNT_ID', '') &&
        this.configService.get<string>('CLOUDFLARE_API_TOKEN', ''),
    );
  }

  async evaluate(
    input: AiEvaluationInput,
    _jsonSchema: Record<string, unknown>,
  ): Promise<{ raw: unknown; modelTag: string }> {
    const accountId = this.configService.get<string>('CLOUDFLARE_ACCOUNT_ID', '');
    const token = this.configService.get<string>('CLOUDFLARE_API_TOKEN', '');
    if (!accountId || !token) {
      throw new Error('Cloudflare Workers AI credentials not configured');
    }
    const model = '@cf/meta/llama-3.1-8b-instruct';
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [
            {
              role: 'system',
              content:
                'Evaluate the accounting answer against rubric and modelAnswer. Include evidenceQuote on every observation. Return JSON only.',
            },
            { role: 'user', content: JSON.stringify(input) },
          ],
        }),
        signal: AbortSignal.timeout(15000),
      },
    );

    if (!res.ok) {
      throw new Error(`Cloudflare AI returned ${res.status}`);
    }
    const data = (await res.json()) as { result?: { response?: string } };
    const content = data.result?.response ?? '{}';
    return { raw: JSON.parse(content) as unknown, modelTag: model };
  }
}
