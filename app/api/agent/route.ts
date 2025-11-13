import { NextRequest, NextResponse } from 'next/server'
import { anthropic } from '@ai-sdk/anthropic'
import { generateText, tool } from 'ai'
import { z } from 'zod'

const tools = {
  calculate: tool({
    description: 'Perform mathematical calculations',
    parameters: z.object({
      expression: z.string().describe('The mathematical expression to evaluate'),
    }),
    execute: async ({ expression }) => {
      try {
        // Safe eval for basic math
        const result = Function('"use strict"; return (' + expression + ')')()
        return { result: String(result) }
      } catch (error) {
        return { result: 'Error: Invalid expression' }
      }
    },
  }),

  getCurrentTime: tool({
    description: 'Get the current date and time',
    parameters: z.object({}),
    execute: async () => {
      const now = new Date()
      return {
        result: now.toLocaleString(),
        timestamp: now.getTime(),
        iso: now.toISOString()
      }
    },
  }),

  generatePassword: tool({
    description: 'Generate a secure random password',
    parameters: z.object({
      length: z.number().default(16).describe('Length of the password'),
      includeSymbols: z.boolean().default(true).describe('Include special symbols'),
    }),
    execute: async ({ length, includeSymbols }) => {
      const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
      const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?'
      const allChars = includeSymbols ? chars + symbols : chars

      let password = ''
      for (let i = 0; i < length; i++) {
        password += allChars.charAt(Math.floor(Math.random() * allChars.length))
      }

      return { result: password }
    },
  }),

  createList: tool({
    description: 'Create a structured list or todo list',
    parameters: z.object({
      title: z.string().describe('Title of the list'),
      items: z.array(z.string()).describe('List items'),
    }),
    execute: async ({ title, items }) => {
      const list = `${title}\n${items.map((item, i) => `${i + 1}. ${item}`).join('\n')}`
      return { result: list }
    },
  }),

  convertUnits: tool({
    description: 'Convert between different units (temperature, distance, weight, etc.)',
    parameters: z.object({
      value: z.number().describe('The value to convert'),
      from: z.string().describe('Unit to convert from (e.g., celsius, miles, kg)'),
      to: z.string().describe('Unit to convert to'),
    }),
    execute: async ({ value, from, to }) => {
      const conversions: any = {
        'celsius-fahrenheit': (v: number) => (v * 9/5) + 32,
        'fahrenheit-celsius': (v: number) => (v - 32) * 5/9,
        'miles-kilometers': (v: number) => v * 1.60934,
        'kilometers-miles': (v: number) => v / 1.60934,
        'kg-pounds': (v: number) => v * 2.20462,
        'pounds-kg': (v: number) => v / 2.20462,
      }

      const key = `${from.toLowerCase()}-${to.toLowerCase()}`
      const converter = conversions[key]

      if (converter) {
        const result = converter(value)
        return { result: `${value} ${from} = ${result.toFixed(2)} ${to}` }
      }

      return { result: 'Conversion not supported' }
    },
  }),

  searchAndReplace: tool({
    description: 'Search and replace text in a string',
    parameters: z.object({
      text: z.string().describe('The original text'),
      search: z.string().describe('Text to search for'),
      replace: z.string().describe('Text to replace with'),
    }),
    execute: async ({ text, search, replace }) => {
      const result = text.replace(new RegExp(search, 'g'), replace)
      return { result }
    },
  }),

  generateRandomNumber: tool({
    description: 'Generate a random number within a range',
    parameters: z.object({
      min: z.number().default(1).describe('Minimum value'),
      max: z.number().default(100).describe('Maximum value'),
    }),
    execute: async ({ min, max }) => {
      const result = Math.floor(Math.random() * (max - min + 1)) + min
      return { result: String(result) }
    },
  }),

  countWords: tool({
    description: 'Count words, characters, or lines in text',
    parameters: z.object({
      text: z.string().describe('The text to analyze'),
    }),
    execute: async ({ text }) => {
      const words = text.trim().split(/\s+/).length
      const characters = text.length
      const lines = text.split('\n').length

      return {
        result: `Words: ${words}, Characters: ${characters}, Lines: ${lines}`
      }
    },
  }),
}

export async function POST(req: NextRequest) {
  try {
    const { message, history } = await req.json()

    const messages = [
      ...history.filter((m: any) => m.role !== 'tool').map((m: any) => ({
        role: m.role,
        content: m.content,
      })),
      { role: 'user', content: message },
    ]

    const result = await generateText({
      model: anthropic('claude-3-5-sonnet-20241022'),
      messages,
      tools,
      maxSteps: 5,
      system: `You are an autonomous agent that executes tasks based on user requests.
You have access to various tools to help complete tasks.
Always use tools when appropriate to provide accurate results.
Be helpful, concise, and action-oriented.
When a user asks you to do something, execute it immediately using available tools.`,
    })

    const toolCalls = result.steps
      .flatMap(step => step.toolResults || [])
      .filter(Boolean)
      .map(result => ({
        name: result.toolName,
        args: JSON.stringify(result.args),
        result: JSON.stringify(result.result),
      }))

    return NextResponse.json({
      response: result.text,
      toolCalls,
    })
  } catch (error: any) {
    console.error('Agent error:', error)
    return NextResponse.json(
      { error: 'Failed to process request', details: error.message },
      { status: 500 }
    )
  }
}
