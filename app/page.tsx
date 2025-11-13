'use client'

import { useState, useRef, useEffect } from 'react'

type Message = {
  role: 'user' | 'assistant' | 'tool'
  content: string
  toolName?: string
  toolResult?: string
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || isLoading) return

    const userMessage = input.trim()
    setInput('')
    setMessages(prev => [...prev, { role: 'user', content: userMessage }])
    setIsLoading(true)

    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMessage, history: messages }),
      })

      if (!response.ok) throw new Error('Failed to get response')

      const data = await response.json()

      if (data.toolCalls && data.toolCalls.length > 0) {
        data.toolCalls.forEach((tool: any) => {
          setMessages(prev => [...prev, {
            role: 'tool',
            content: `🔧 ${tool.name}: ${tool.args}`,
            toolName: tool.name,
            toolResult: tool.result
          }])
        })
      }

      setMessages(prev => [...prev, { role: 'assistant', content: data.response }])
    } catch (error) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: 'Sorry, I encountered an error processing your request.'
      }])
    } finally {
      setIsLoading(false)
    }
  }

  const handleExampleClick = (example: string) => {
    setInput(example)
  }

  return (
    <div className="container">
      <div className="header">
        <h1>🤖 Autonomous Agent</h1>
        <p>Tell me what to do and I'll execute it for you</p>
      </div>

      <div className="chat-container">
        <div className="messages">
          {messages.length === 0 ? (
            <div className="empty-state">
              <h3>Ready to assist!</h3>
              <p>Try these examples:</p>
              <div className="examples">
                <div className="example" onClick={() => handleExampleClick('Calculate 15% tip on $87.50')}>
                  💰 Calculate 15% tip on $87.50
                </div>
                <div className="example" onClick={() => handleExampleClick('Generate a random password')}>
                  🔐 Generate a random password
                </div>
                <div className="example" onClick={() => handleExampleClick('What\'s the current timestamp?')}>
                  ⏰ What's the current timestamp?
                </div>
                <div className="example" onClick={() => handleExampleClick('Create a todo list for learning React')}>
                  ✅ Create a todo list for learning React
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div key={idx} className={`message ${msg.role}`}>
                {msg.content}
                {msg.toolResult && (
                  <div className="tool-result">→ {msg.toolResult}</div>
                )}
              </div>
            ))
          )}
          {isLoading && (
            <div className="thinking">
              <span>Agent is working</span>
              <div className="thinking-dots">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="input-container">
          <form className="input-form" onSubmit={handleSubmit}>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tell me what to do..."
              disabled={isLoading}
            />
            <button type="submit" disabled={isLoading || !input.trim()}>
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
