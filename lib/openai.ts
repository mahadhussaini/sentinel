import OpenAI from 'openai'
import { config } from './config.server'

// Configuration interface
interface OpenAIConfig {
  apiKey: string
  model?: string
  maxTokens?: number
  temperature?: number
}

// Error types
export class OpenAIError extends Error {
  constructor(message: string, public code?: string) {
    super(message)
    this.name = 'OpenAIError'
  }
}

export class OpenAIMissingKeyError extends OpenAIError {
  constructor() {
    super('OpenAI API key is required but not provided. Please set OPENAI_API_KEY environment variable.')
    this.name = 'OpenAIMissingKeyError'
  }
}

export class OpenAIInvalidKeyError extends OpenAIError {
  constructor() {
    super('OpenAI API key is invalid or expired. Please check your API key.')
    this.name = 'OpenAIInvalidKeyError'
  }
}

export class OpenAIQuotaExceededError extends OpenAIError {
  constructor() {
    super('OpenAI API quota exceeded. Please check your usage limits.')
    this.name = 'OpenAIQuotaExceededError'
  }
}

// OpenAI Service class
class OpenAIService {
  private client: OpenAI | null = null
  private config: OpenAIConfig

  constructor() {
    this.config = this.loadConfig()
    this.initializeClient()
  }

  private loadConfig(): OpenAIConfig {
    if (!config.openai.apiKey) {
      throw new OpenAIMissingKeyError()
    }

    return {
      apiKey: config.openai.apiKey,
      model: config.openai.model,
      maxTokens: config.openai.maxTokens,
      temperature: config.openai.temperature
    }
  }

  private initializeClient(): void {
    try {
      this.client = new OpenAI({
        apiKey: this.config.apiKey
      })
    } catch (error) {
      throw new OpenAIError('Failed to initialize OpenAI client')
    }
  }

  private handleError(error: any): never {
    if (error?.status === 401) {
      throw new OpenAIInvalidKeyError()
    }
    if (error?.status === 429) {
      throw new OpenAIQuotaExceededError()
    }
    if (error?.message) {
      throw new OpenAIError(`OpenAI API error: ${error.message}`)
    }
    throw new OpenAIError('Unknown OpenAI API error occurred')
  }

  /**
   * Generate a chat completion using OpenAI
   */
  async generateChatResponse(
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
    options?: {
      model?: string
      maxTokens?: number
      temperature?: number
    }
  ): Promise<string> {
    if (!this.client) {
      throw new OpenAIError('OpenAI client not initialized')
    }

    const model = options?.model || this.config.model
    const maxTokens = options?.maxTokens || this.config.maxTokens
    const temperature = options?.temperature || this.config.temperature

    try {
      const completion = await this.client.chat.completions.create({
        model: model as string,
        messages,
        max_tokens: maxTokens,
        temperature
      })

      const content = completion.choices[0]?.message?.content
      if (!content) {
        throw new OpenAIError('No response generated from OpenAI')
      }

      return content
    } catch (error) {
      this.handleError(error)
    }
  }

  /**
   * Analyze text for security threats using OpenAI
   */
  async analyzeSecurityThreat(
    text: string,
    context?: string
  ): Promise<{
    threatLevel: 'low' | 'medium' | 'high' | 'critical'
    confidence: number
    description: string
    recommendations: string[]
  }> {
    const systemPrompt = `You are a cybersecurity expert analyzing potential security threats. Analyze the provided text and context for security threats.

Respond with a JSON object containing:
- threatLevel: "low" | "medium" | "high" | "critical"
- confidence: number between 0-100
- description: brief description of the threat
- recommendations: array of security recommendations

Only respond with valid JSON.`

    const userPrompt = context
      ? `Context: ${context}\n\nText to analyze: ${text}`
      : `Text to analyze: ${text}`

    const messages = [
      { role: 'system' as const, content: systemPrompt },
      { role: 'user' as const, content: userPrompt }
    ]

    try {
      const response = await this.generateChatResponse(messages, {
        temperature: 0.3, // Lower temperature for more consistent analysis
        maxTokens: 500
      })

      // Parse JSON response
      const analysis = JSON.parse(response)

      // Validate response structure
      if (!analysis.threatLevel || !analysis.confidence || !analysis.description || !Array.isArray(analysis.recommendations)) {
        throw new OpenAIError('Invalid analysis response format')
      }

      return analysis
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new OpenAIError('Failed to parse OpenAI analysis response')
      }
      throw error
    }
  }

  /**
   * Generate security recommendations based on a scenario
   */
  async generateSecurityAdvice(
    scenario: string,
    userLevel: 'beginner' | 'intermediate' | 'advanced' = 'intermediate'
  ): Promise<{
    advice: string
    actionItems: string[]
    resources: string[]
  }> {
    const systemPrompt = `You are a cybersecurity expert providing advice to ${userLevel} users. Provide clear, actionable security advice.

Respond with a JSON object containing:
- advice: comprehensive security advice
- actionItems: array of specific actionable steps
- resources: array of additional resources or tools to consider

Keep advice appropriate for ${userLevel} level users. Use simple language for beginners, technical details for advanced users.`

    const messages = [
      { role: 'system' as const, content: systemPrompt },
      { role: 'user' as const, content: `Security scenario: ${scenario}` }
    ]

    try {
      const response = await this.generateChatResponse(messages, {
        temperature: 0.4,
        maxTokens: 800
      })

      const advice = JSON.parse(response)

      if (!advice.advice || !Array.isArray(advice.actionItems) || !Array.isArray(advice.resources)) {
        throw new OpenAIError('Invalid advice response format')
      }

      return advice
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new OpenAIError('Failed to parse OpenAI advice response')
      }
      throw error
    }
  }

  /**
   * Test the OpenAI connection
   */
  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      await this.generateChatResponse([
        { role: 'user', content: 'Hello, this is a test message. Respond with "Connection successful".' }
      ], {
        maxTokens: 50
      })
      return { success: true, message: 'OpenAI connection successful' }
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Unknown connection error'
      }
    }
  }

  /**
   * Get current configuration (without sensitive data)
   */
  getConfig(): { model: string; maxTokens: number; temperature: number } {
    return {
      model: this.config.model!,
      maxTokens: this.config.maxTokens!,
      temperature: this.config.temperature!
    }
  }
}

// Lazy initialization of OpenAI service (server-side only)
let openaiServiceInstance: OpenAIService | null = null

export const openaiService = new Proxy({} as OpenAIService, {
  get(target, prop) {
    // Only initialize on server side
    if (typeof window === 'undefined') {
      if (!openaiServiceInstance) {
        openaiServiceInstance = new OpenAIService()
      }
      return openaiServiceInstance[prop as keyof OpenAIService]
    }
    // Return a no-op function for client side
    return () => Promise.resolve({ error: 'OpenAI service not available on client' })
  }
})

// Export types
export type { OpenAIConfig }
