// Client-safe configuration
// This file can be safely imported by client-side components

export interface AppConfig {
  openai: {
    model: string
    maxTokens: number
    temperature: number
  }
  app: {
    environment: 'development' | 'production' | 'test'
    isDevelopment: boolean
    isProduction: boolean
  }
}

// Client-safe configuration (no sensitive data)
export const config: AppConfig = {
  openai: {
    model: process.env.NEXT_PUBLIC_OPENAI_MODEL || 'gpt-4.1-nano',
    maxTokens: parseInt(process.env.NEXT_PUBLIC_OPENAI_MAX_TOKENS || '1000'),
    temperature: parseFloat(process.env.NEXT_PUBLIC_OPENAI_TEMPERATURE || '0.7')
  },
  app: {
    environment: (process.env.NODE_ENV as 'development' | 'production' | 'test') || 'development',
    isDevelopment: process.env.NODE_ENV !== 'production',
    isProduction: process.env.NODE_ENV === 'production'
  }
}

// Helper functions (client-safe)
export function isOpenAIConfigured(): boolean {
  // Check if the API is available by making a test request
  // This will be determined by whether the API routes work
  return true // Assume configured unless API calls fail
}

export function getOpenAIModel(): string {
  return config.openai.model
}

export function getOpenAIMaxTokens(): number {
  return config.openai.maxTokens
}

export function getOpenAITemperature(): number {
  return config.openai.temperature
}