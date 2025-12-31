import { NextResponse } from 'next/server'

export interface APIResponse<T = any> {
  success: boolean
  data?: T
  error?: string
  details?: any
  timestamp: string
}

export interface APIError {
  error: string
  details?: any
  timestamp: string
}

// Standard API response helpers
export function successResponse<T>(data: T, status = 200): NextResponse<APIResponse<T>> {
  return NextResponse.json({
    success: true,
    data,
    timestamp: new Date().toISOString()
  }, { status })
}

export function errorResponse(
  message: string,
  status = 500,
  details?: any
): NextResponse<APIError> {
  return NextResponse.json({
    error: message,
    details,
    timestamp: new Date().toISOString()
  }, { status })
}

// Validation helpers
export function validateRequired(value: any, fieldName: string): string | null {
  if (value === null || value === undefined) {
    return `${fieldName} is required`
  }
  if (typeof value === 'string' && value.trim().length === 0) {
    return `${fieldName} cannot be empty`
  }
  return null
}

export function validateString(value: any, fieldName: string, maxLength?: number): string | null {
  if (typeof value !== 'string') {
    return `${fieldName} must be a string`
  }
  if (maxLength && value.length > maxLength) {
    return `${fieldName} must be ${maxLength} characters or less`
  }
  return null
}

export function validateEmail(email: string): string | null {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(email)) {
    return 'Invalid email format'
  }
  if (email.length > 254) {
    return 'Email is too long'
  }
  return null
}

export function validateDomain(domain: string): string | null {
  const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/
  if (!domainRegex.test(domain)) {
    return 'Invalid domain format'
  }
  if (domain.length > 253) {
    return 'Domain is too long'
  }
  return null
}

export function validateDateRange(startDate: string, endDate: string): string | null {
  const start = new Date(startDate)
  const end = new Date(endDate)

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return 'Invalid date format. Use ISO date strings (YYYY-MM-DD)'
  }

  if (start > end) {
    return 'Start date cannot be after end date'
  }

  return null
}

// Rate limiting helper (simple in-memory implementation)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>()

export function checkRateLimit(
  identifier: string,
  limit = 100,
  windowMs = 15 * 60 * 1000 // 15 minutes
): { allowed: boolean; remaining: number; resetTime: number } {
  const now = Date.now()
  const key = identifier
  const existing = rateLimitStore.get(key)

  if (!existing || now > existing.resetTime) {
    // Reset or initialize
    rateLimitStore.set(key, {
      count: 1,
      resetTime: now + windowMs
    })
    return { allowed: true, remaining: limit - 1, resetTime: now + windowMs }
  }

  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetTime: existing.resetTime }
  }

  existing.count++
  return { allowed: true, remaining: limit - existing.count, resetTime: existing.resetTime }
}

// Logging helper
export function logAPIRequest(
  endpoint: string,
  method: string,
  ip?: string,
  userAgent?: string,
  error?: any
): void {
  const timestamp = new Date().toISOString()
  const logData = {
    timestamp,
    endpoint,
    method,
    ip: ip || 'unknown',
    userAgent: userAgent || 'unknown',
    error: error ? {
      message: error.message,
      stack: error.stack
    } : null
  }

  if (error) {
    console.error('API Error:', logData)
  } else {
    console.log('API Request:', logData)
  }
}

// CORS headers helper
export function corsHeaders(origin = '*'): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400', // 24 hours
  }
}

// Input sanitization
export function sanitizeString(input: string): string {
  return input
    .trim()
    .replace(/[<>]/g, '') // Remove potential HTML tags
    .slice(0, 1000) // Limit length
}

export function sanitizeEmail(email: string): string {
  return email.trim().toLowerCase().slice(0, 254)
}

// Pagination helper
export interface PaginationOptions {
  page?: number
  limit?: number
  offset?: number
}

export interface PaginatedResponse<T> {
  data: T[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNext: boolean
    hasPrev: boolean
  }
}

export function createPaginatedResponse<T>(
  data: T[],
  total: number,
  options: PaginationOptions = {}
): PaginatedResponse<T> {
  const page = Math.max(1, options.page || 1)
  const limit = Math.min(100, Math.max(1, options.limit || 20))
  const offset = options.offset || (page - 1) * limit
  const totalPages = Math.ceil(total / limit)

  return {
    data: data.slice(offset, offset + limit),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1
    }
  }
}
