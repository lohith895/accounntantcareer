import * as Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  PORT: Joi.number().port().default(4000),
  CORS_ORIGIN: Joi.string().default('http://localhost:3000'),
  MONGODB_URI: Joi.string().required(),
  REDIS_URL: Joi.string().required(),
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  AES_ENCRYPTION_KEY: Joi.string()
    .length(64)
    .hex()
    .required(),
  STORAGE_DIR: Joi.string().default('./storage'),
  FILE_URL_SECRET: Joi.string()
    .min(32)
    .default('dev-file-url-secret-accountantscareer-32chars'),
  RECORDING_SOURCE_HOST: Joi.string().allow('').default(''),
  RECORDING_SOURCE_DIR: Joi.string().allow('').default('./recordings-tmp'),
  ADMIN_SEED_EMAIL: Joi.string().email().default('admin@accountantscareer.com'),
  ADMIN_SEED_PASSWORD: Joi.string().min(8).default('Password@123'),
  RAZORPAY_KEY_ID: Joi.string().default('rzp_test_placeholder'),
  RAZORPAY_KEY_SECRET: Joi.string().default('rzp_test_secret_placeholder'),
  RAZORPAY_WEBHOOK_SECRET: Joi.string().default('rzp_webhook_secret_placeholder'),
  OLLAMA_URL: Joi.string().default('http://localhost:11434'),
  GROQ_API_KEY: Joi.string().allow('').default(''),
  GROQ_MODEL: Joi.string().default('openai/gpt-oss-120b'),
  CLOUDFLARE_ACCOUNT_ID: Joi.string().allow('').default(''),
  CLOUDFLARE_API_TOKEN: Joi.string().allow('').default(''),
  LIVEKIT_URL: Joi.string().default('http://localhost:7880'),
  LIVEKIT_PUBLIC_URL: Joi.string().default('ws://localhost:7880'),
  LIVEKIT_API_KEY: Joi.string().default('devkey'),
  LIVEKIT_API_SECRET: Joi.string().default('secret'),
  RECORDING_ENABLED: Joi.boolean().default(false),
  SMTP_HOST: Joi.string().allow('').default(''),
  SMTP_PORT: Joi.number().port().default(587),
  SMTP_USER: Joi.string().allow('').default(''),
  SMTP_PASS: Joi.string().allow('').default(''),
  SMTP_FROM: Joi.string().default('no-reply@accountantscareer.com'),
});
