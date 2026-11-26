import * as fs from 'fs';
import * as path from 'path';
import { UnprocessableEntityException } from '@nestjs/common';
import { AiReportSchema, AiService } from './ai.service';
import { AiProvider } from './ai.providers';
import { SystemClock } from '@common/utils/clock';

describe('AiModule & AiService', () => {
  it('ARCHITECTURE: AiModule has NO dependency on ApplicationsModule', () => {
    const aiDir = __dirname;
    const files = fs.readdirSync(aiDir).filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'));
    for (const file of files) {
      const content = fs.readFileSync(path.join(aiDir, file), 'utf8');
      expect(content).not.toMatch(/modules\/applications/);
      expect(content).not.toMatch(/ApplicationsModule/);
      expect(content).not.toMatch(/ApplicationsService/);
    }
  });

  it('rejects observation without evidenceQuote', () => {
    expect(() =>
      AiReportSchema.parse({
        categoryScores: [{ category: 'GST', score: 8, max: 10 }],
        observations: [{ claim: 'Good knowledge', evidenceQuote: '' }],
        strengths: ['Accurate'],
        gaps: [],
        recommendations: [],
        summary: 'Strong candidate',
        confidence: 0.9,
      }),
    ).toThrow();
  });

  it('retries once on invalid JSON and falls back across provider order', async () => {
    const ollamaCalls: number[] = [];
    const groqCalls: number[] = [];

    const mockOllama: AiProvider = {
      name: 'ollama',
      evaluate: jest.fn().mockImplementation(async () => {
        ollamaCalls.push(1);
        return { raw: { invalid: true }, modelTag: 'qwen3:4b' };
      }),
    };

    const mockGroq: AiProvider = {
      name: 'groq',
      evaluate: jest.fn().mockImplementation(async () => {
        groqCalls.push(1);
        return {
          raw: {
            categoryScores: [{ category: 'GST', score: 9, max: 10 }],
            observations: [
              { claim: 'Knows 3B', evidenceQuote: 'GSTR-3B filed monthly' },
            ],
            strengths: ['GST'],
            gaps: [],
            recommendations: [],
            summary: 'Ready for senior role',
            confidence: 0.88,
          },
          modelTag: 'llama-3.3-70b',
        };
      }),
    };

    const settingsMock = {
      getValue: jest.fn().mockResolvedValue('["groq","cloudflare"]'),
    };

    const service = new AiService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      [mockOllama, mockGroq],
      new SystemClock(),
      settingsMock as never,
      {} as never,
      {} as never,
      {} as never,
    );

    const result = await service.evaluateWithFallback({
      rubric: 'Check GSTR-3B',
      modelAnswer: 'GSTR-3B monthly',
      candidateAnswer: 'GSTR-3B filed monthly',
    });

    expect(ollamaCalls).toHaveLength(2); // Retried once
    expect(groqCalls).toHaveLength(1);
    expect(result.provider).toBe('groq');
    expect(result.report.confidence).toBe(0.88);
  });

  it('uses Ollama only when AI_FALLBACK_PROVIDERS is [] (default)', async () => {
    const mockOllama: AiProvider = {
      name: 'ollama',
      evaluate: jest.fn().mockRejectedValue(new Error('Ollama down')),
    };
    const mockGroq: AiProvider = {
      name: 'groq',
      isConfigured: () => true,
      evaluate: jest.fn(),
    };
    const settingsMock = { getValue: jest.fn().mockResolvedValue('[]') };

    const service = new AiService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      [mockOllama, mockGroq],
      new SystemClock(),
      settingsMock as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(
      service.evaluateWithFallback({
        rubric: 'r',
        modelAnswer: 'm',
        candidateAnswer: 'c',
      }),
    ).rejects.toThrow();
    expect(mockGroq.evaluate).not.toHaveBeenCalled();
  });

  it('disables Groq fallback unless API key is configured even when enabled in setting', async () => {
    const mockOllama: AiProvider = {
      name: 'ollama',
      evaluate: jest.fn().mockRejectedValue(new Error('Ollama down')),
    };
    const mockGroq: AiProvider = {
      name: 'groq',
      isConfigured: () => false,
      evaluate: jest.fn(),
    };
    const settingsMock = { getValue: jest.fn().mockResolvedValue('["groq"]') };

    const service = new AiService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      [mockOllama, mockGroq],
      new SystemClock(),
      settingsMock as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(
      service.evaluateWithFallback({
        rubric: 'r',
        modelAnswer: 'm',
        candidateAnswer: 'c',
      }),
    ).rejects.toThrow();
    expect(mockGroq.evaluate).not.toHaveBeenCalled();
  });

  it('marks report FAILED and notifies Admin on final failure', async () => {
    const createMock = jest.fn().mockResolvedValue({
      toJSON: () => ({ id: 'eval1', status: 'FAILED' }),
    });
    const notifyMock = jest.fn().mockResolvedValue(null);

    const service = new AiService(
      { create: createMock } as never,
      {} as never,
      { find: () => ({ exec: jest.fn().mockResolvedValue([{ _id: 'adm1', email: 'admin@test.com' }]) }) } as never,
      {} as never,
      [],
      new SystemClock(),
      { getValue: jest.fn().mockResolvedValue('qwen3:4b') } as never,
      { getAttemptForAi: jest.fn().mockResolvedValue({ attempt: { _id: 'att1', applicantId: 'app1' } }) } as never,
      {} as never,
      { notify: notifyMock } as never,
    );

    const res = await service.markEvaluationFailed('att1', 'Ollama timeout');
    expect(res.status).toBe('FAILED');
    expect(createMock).toHaveBeenCalledWith(expect.objectContaining({ status: 'FAILED', errorMessage: 'Ollama timeout' }));
    expect(notifyMock).toHaveBeenCalledWith(expect.objectContaining({ userId: 'adm1', title: 'AI Evaluation Failed' }));
  });

  it('rejects JD enhancement introducing unverified numbers or salary', () => {
    const service = new AiService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      [],
      new SystemClock(),
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    expect(() =>
      service.assertNoHallucinatedFacts(
        'Handle Tally Prime and GSTR-3B filing.',
        'Handle Tally Prime and GSTR-3B filing with 8 LPA salary.',
      ),
    ).toThrow(UnprocessableEntityException);
  });
});
