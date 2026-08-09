export default () => ({
  port: parseInt(process.env.BACKEND_PORT || '3000', 10),
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-secret-change-me',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  },
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3001',
  groq: {
    apiKey: process.env.GROQ_API_KEY || '',
    llmModel: process.env.GROQ_LLM_MODEL || 'llama-3.3-70b-versatile',
    sttModel: process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo',
  },
});
