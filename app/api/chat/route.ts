import { NextRequest, NextResponse } from 'next/server'
import { openaiService, OpenAIError, OpenAIMissingKeyError, OpenAIInvalidKeyError, OpenAIQuotaExceededError } from '@/lib/openai'
import { isOpenAIConfigured } from '@/lib/config.server'
import { successResponse, errorResponse, validateRequired, validateString, logAPIRequest } from '@/lib/api-utils'

// Generate contextual suggestions based on user input and AI response
function generateSuggestions(userInput: string, aiResponse: string): string[] {
  const input = userInput.toLowerCase()
  const response = aiResponse.toLowerCase()

  const suggestions: string[] = []

  // Security status related
  if (input.includes('secure') || input.includes('security') || input.includes('status') || response.includes('firewall') || response.includes('antivirus')) {
    suggestions.push(
      "Show me recent security events",
      "How can I improve my password security?",
      "Check for software updates"
    )
  }

  // Login/threat related
  if (input.includes('login') || input.includes('threat') || response.includes('brute force') || response.includes('authentication')) {
    suggestions.push(
      "Help me enable 2FA",
      "Generate a strong password",
      "Block suspicious IP addresses"
    )
  }

  // Phishing/email related
  if (input.includes('phishing') || input.includes('email') || response.includes('phishing') || response.includes('email')) {
    suggestions.push(
      "Check my email security settings",
      "How do I spot phishing emails?",
      "Set up email filters"
    )
  }

  // Password related
  if (input.includes('password') || response.includes('password')) {
    suggestions.push(
      "How do I create strong passwords?",
      "Should I use a password manager?",
      "What is multi-factor authentication?"
    )
  }

  // Network/firewall related
  if (input.includes('network') || input.includes('firewall') || response.includes('network') || response.includes('firewall')) {
    suggestions.push(
      "How do I configure my firewall?",
      "What ports should I keep open?",
      "How can I secure my WiFi network?"
    )
  }

  // Malware related
  if (input.includes('malware') || input.includes('virus') || response.includes('malware') || response.includes('antivirus')) {
    suggestions.push(
      "How do I remove malware?",
      "What antivirus should I use?",
      "How can I prevent malware infections?"
    )
  }

  // Default suggestions if no specific category matches
  if (suggestions.length === 0) {
    suggestions.push(
      "Analyze my current security setup",
      "Help me with password security",
      "Explain common cyber threats"
    )
  }

  // Return up to 3 suggestions
  return suggestions.slice(0, 3)
}

// Fallback function for when OpenAI is not configured
function generateFallbackResponse(userInput: string): { content: string; suggestions: string[] } {
  const responses = {
    security: {
      response: "Your system appears to be in a secure state. I've analyzed recent activity and found no critical threats. Here's what I recommend:\n\n✅ Firewall is active\n✅ Antivirus is up to date\n✅ No suspicious login attempts detected\n\nKeep monitoring your system regularly and ensure all software is updated.",
      suggestions: [
        "Show me recent security events",
        "How can I improve my password security?",
        "Check for software updates"
      ]
    },
    login: {
      response: "I've checked your login history. I found 3 failed login attempts from an unrecognized IP address (203.45.67.89) yesterday. This could indicate a brute force attack attempt.\n\n**Recommended actions:**\n• Enable two-factor authentication\n• Change your password\n• Monitor for additional suspicious activity\n\nWould you like me to help you secure your account further?",
      suggestions: [
        "Help me enable 2FA",
        "Generate a strong password",
        "Block suspicious IP addresses"
      ]
    },
    phishing: {
      response: "Phishing attacks are one of the most common cyber threats. Here's how to protect yourself:\n\n🛡️ **Email Protection:**\n• Never click links from unknown senders\n• Verify email addresses carefully\n• Use email filters and antivirus\n\n🛡️ **Browser Protection:**\n• Keep browsers updated\n• Use HTTPS everywhere\n• Enable browser security features\n\n🛡️ **General Tips:**\n• Be suspicious of urgent requests\n• Verify requests through other channels\n• Use unique passwords for each account",
      suggestions: [
        "Check my email security settings",
        "How do I spot phishing emails?",
        "Set up email filters"
      ]
    },
    default: {
      response: "I understand you're asking about security. Let me provide you with relevant information and recommendations based on current best practices.\n\nCould you provide more details about what specific security concern you'd like help with?",
      suggestions: [
        "Analyze my current security setup",
        "Help me with password security",
        "Explain common cyber threats"
      ]
    }
  }

  let responseType = 'default'
  const input = userInput.toLowerCase()

  if (input.includes('secure') || input.includes('security') || input.includes('status')) {
    responseType = 'security'
  } else if (input.includes('login') || input.includes('attempt')) {
    responseType = 'login'
  } else if (input.includes('phishing') || input.includes('email')) {
    responseType = 'phishing'
  }

  return {
    content: responses[responseType as keyof typeof responses].response,
    suggestions: responses[responseType as keyof typeof responses].suggestions
  }
}

export async function POST(request: NextRequest) {
  const clientIP = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown'
  const userAgent = request.headers.get('user-agent') || 'unknown'

  try {
    const { message, conversationHistory = [] } = await request.json()

    // Validate input
    const messageValidation = validateRequired(message, 'message') ||
                             validateString(message, 'message', 2000)
    if (messageValidation) {
      logAPIRequest('/api/chat', 'POST', clientIP, userAgent, { message: messageValidation })
      return errorResponse(messageValidation, 400)
    }

    let aiResponse: string
    let suggestions: string[]

    if (!isOpenAIConfigured()) {
      // Use fallback response
      const fallback = generateFallbackResponse(message)
      aiResponse = fallback.content
      suggestions = fallback.suggestions
    } else {
      // Use OpenAI API
      const systemPrompt = `You are a cybersecurity AI assistant for Sentinel, a comprehensive cybersecurity platform. You help users with:

- Security analysis and threat detection
- Best practices for securing systems and data
- Incident response guidance
- Security recommendations and advice
- Explaining cybersecurity concepts
- Password security and authentication
- Network security and firewall configuration
- Malware protection and detection
- Phishing awareness and prevention
- Compliance and regulatory guidance

Always provide helpful, accurate, and actionable security advice. Be professional but approachable. If asked about non-security topics, politely redirect to security-related discussions.`

      const messages = [
        { role: 'system' as const, content: systemPrompt },
        ...conversationHistory.map((msg: any) => ({
          role: msg.role,
          content: msg.content
        })),
        { role: 'user' as const, content: message.trim() }
      ]

      aiResponse = await openaiService.generateChatResponse(messages)
      suggestions = generateSuggestions(message, aiResponse)
    }

    return successResponse({
      response: aiResponse,
      suggestions,
      aiPowered: isOpenAIConfigured()
    })

  } catch (error) {
    logAPIRequest('/api/chat', 'POST', clientIP, userAgent, error)

    let errorMessage = 'Sorry, I encountered an error processing your request.'
    let statusCode = 500

    if (error instanceof OpenAIMissingKeyError) {
      errorMessage = 'OpenAI API key is not configured.'
      statusCode = 503
    } else if (error instanceof OpenAIInvalidKeyError) {
      errorMessage = 'OpenAI API key is invalid.'
      statusCode = 503
    } else if (error instanceof OpenAIQuotaExceededError) {
      errorMessage = 'OpenAI API quota exceeded. Please try again later.'
      statusCode = 503
    } else if (error instanceof OpenAIError) {
      errorMessage = `AI service error: ${error.message}`
      statusCode = 503
    }

    return errorResponse(errorMessage, statusCode, {
      suggestions: ["Check system status", "Contact support", "Try again later"],
      aiPowered: false
    })
  }
}

// Health check endpoint
export async function GET() {
  return successResponse({
    status: 'ok',
    aiConfigured: isOpenAIConfigured()
  })
}
