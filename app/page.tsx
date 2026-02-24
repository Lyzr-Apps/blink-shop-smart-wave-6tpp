'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Progress } from '@/components/ui/progress'
import {
  FaEye,
  FaMicrophone,
  FaShoppingCart,
  FaVolumeUp,
  FaArrowLeft,
  FaSearch,
  FaAccessibleIcon,
  FaCreditCard,
  FaTrash,
  FaCheck,
  FaChevronRight,
  FaChevronLeft,
  FaEyeSlash,
} from 'react-icons/fa'
import {
  MdAccessibility,
  MdRecordVoiceOver,
} from 'react-icons/md'
import {
  BiMicrophone,
  BiMicrophoneOff,
} from 'react-icons/bi'
import {
  BsEyeFill,
  BsCart3,
  BsCreditCard2Front,
} from 'react-icons/bs'

// ============================================
// Types
// ============================================

interface Product {
  name: string
  price: string
  original_price: string
  rating: string
  availability: string
  features: string[]
  image_description: string
}

interface CartItem {
  name: string
  price: string
  quantity: string
}

interface CartData {
  items: CartItem[]
  total: string
}

interface AgentResponse {
  action: string
  message: string
  products: Product[]
  cart: CartData
  current_product_index: string
  total_products: string
  navigation_hint: string
}

type ViewType = 'home' | 'products' | 'product_detail' | 'cart' | 'checkout'

// ============================================
// Constants
// ============================================

const AGENT_ID = '699d1e5986621feaca1b03b9'

const SAMPLE_PRODUCTS: Product[] = [
  {
    name: 'Sony WH-1000XM5 Wireless Noise Cancelling Headphones',
    price: '$348.00',
    original_price: '$399.99',
    rating: '4.7 out of 5 stars',
    availability: 'In Stock',
    features: [
      'Industry-leading noise cancellation with Auto NC Optimizer',
      '30-hour battery life with quick charging',
      'Crystal clear hands-free calling with 4 beamforming microphones',
      'Multipoint connection for seamless switching between devices',
      'Ultra-comfortable lightweight design at 250g',
    ],
    image_description: 'Black over-ear headphones with a sleek, minimalist design featuring soft ear cushions and an adjustable headband',
  },
  {
    name: 'Apple iPad Air M2 11-inch 256GB',
    price: '$599.00',
    original_price: '$649.00',
    rating: '4.8 out of 5 stars',
    availability: 'In Stock',
    features: [
      'M2 chip with 8-core CPU and 10-core GPU',
      '11-inch Liquid Retina display with True Tone',
      'Touch ID for secure authentication',
      'Compatible with Apple Pencil Pro and Magic Keyboard',
      'All-day battery life up to 10 hours',
    ],
    image_description: 'Silver tablet with a thin bezel display showing a colorful abstract wallpaper, positioned at a slight angle',
  },
  {
    name: 'Ember Temperature Control Smart Mug 2',
    price: '$129.95',
    original_price: '$149.95',
    rating: '4.4 out of 5 stars',
    availability: 'In Stock - Ships in 2 days',
    features: [
      'Choose your exact drinking temperature from 120 to 145 degrees F',
      '1.5 hour battery life, all-day with charging coaster',
      'App-controlled temperature presets',
      'Hand wash safe, 14oz capacity',
      'Auto sleep when empty and remembers last temperature setting',
    ],
    image_description: 'Matte black ceramic smart mug on a wireless charging coaster, with a subtle LED light ring at the base',
  },
]

const SAMPLE_CART: CartData = {
  items: [
    { name: 'Sony WH-1000XM5 Wireless Headphones', price: '$348.00', quantity: '1' },
    { name: 'Ember Smart Mug 2', price: '$129.95', quantity: '2' },
  ],
  total: '$607.90',
}

// ============================================
// ErrorBoundary
// ============================================

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center" style={{ background: '#0a0a0a', color: '#ffffff' }}>
          <div className="text-center p-8 max-w-md">
            <FaAccessibleIcon className="mx-auto mb-4" size={48} color="#e94560" />
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="mb-4 text-sm" style={{ color: '#a0a0b0' }}>{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-6 py-3 rounded-lg text-sm font-semibold"
              style={{ background: '#e94560', color: '#ffffff' }}
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================================
// Helper: Markdown Renderer
// ============================================

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// ============================================
// Sub-Components
// ============================================

function StarRating({ rating }: { rating: string }) {
  const numMatch = rating?.match(/[\d.]+/)
  const num = numMatch ? parseFloat(numMatch[0]) : 0
  const fullStars = Math.floor(num)
  const hasHalf = num - fullStars >= 0.3
  const emptyStars = 5 - fullStars - (hasHalf ? 1 : 0)

  return (
    <div className="flex items-center gap-1" aria-label={rating || 'No rating'}>
      {Array.from({ length: fullStars }).map((_, i) => (
        <span key={`full-${i}`} className="text-yellow-400 text-lg">&#9733;</span>
      ))}
      {hasHalf && <span className="text-yellow-400 text-lg">&#9733;</span>}
      {Array.from({ length: Math.max(0, emptyStars) }).map((_, i) => (
        <span key={`empty-${i}`} className="text-lg" style={{ color: '#3a3a5a' }}>&#9733;</span>
      ))}
      <span className="ml-2 text-sm" style={{ color: '#a0a0b0' }}>{rating ?? ''}</span>
    </div>
  )
}

function StatusIndicator({ active, label }: { active: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2" aria-label={`${label}: ${active ? 'Active' : 'Inactive'}`}>
      <div
        className={`w-2.5 h-2.5 rounded-full ${active ? 'animate-pulse' : ''}`}
        style={{ background: active ? '#4ade80' : '#4a4a6a' }}
      />
      <span className="text-xs font-medium" style={{ color: active ? '#4ade80' : '#6a6a8a' }}>
        {label}
      </span>
    </div>
  )
}

function SpeechWaveform({ active }: { active: boolean }) {
  if (!active) return null
  return (
    <div className="flex items-center gap-0.5 h-6" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((i) => (
        <div
          key={i}
          className="w-1 rounded-full animate-pulse"
          style={{
            background: '#e94560',
            height: `${8 + Math.sin(i * 1.2) * 12}px`,
            animationDelay: `${i * 0.1}s`,
            animationDuration: `${0.4 + i * 0.1}s`,
          }}
        />
      ))}
    </div>
  )
}

function ProductCard({
  product,
  index,
  isFocused,
  onSelect,
  onAddToCart,
}: {
  product: Product
  index: number
  isFocused: boolean
  onSelect: () => void
  onAddToCart: () => void
}) {
  return (
    <article
      role="article"
      aria-label={`Product ${index + 1}: ${product?.name ?? 'Unknown'}`}
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => { if (e.key === 'Enter') onSelect() }}
      className="rounded-xl p-5 transition-all duration-300 cursor-pointer"
      style={{
        background: isFocused ? '#1e2a4a' : '#1a1a2e',
        border: isFocused ? '3px solid #fbbf24' : '2px solid #2a2a4a',
        boxShadow: isFocused ? '0 0 20px rgba(251,191,36,0.2)' : 'none',
      }}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-bold leading-tight" style={{ color: '#ffffff' }}>
            {product?.name ?? 'Unknown Product'}
          </h3>
          <Badge
            className="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full"
            style={{
              background: product?.availability?.toLowerCase()?.includes('in stock') ? 'rgba(74,222,128,0.15)' : 'rgba(233,69,96,0.15)',
              color: product?.availability?.toLowerCase()?.includes('in stock') ? '#4ade80' : '#e94560',
              border: `1px solid ${product?.availability?.toLowerCase()?.includes('in stock') ? 'rgba(74,222,128,0.3)' : 'rgba(233,69,96,0.3)'}`,
            }}
          >
            {product?.availability ?? 'Unknown'}
          </Badge>
        </div>

        <p className="text-sm italic" style={{ color: '#8a8aa0' }}>
          {product?.image_description ?? ''}
        </p>

        <div className="flex items-baseline gap-3">
          <span className="text-2xl font-bold" style={{ color: '#e94560' }}>
            {product?.price ?? '$0.00'}
          </span>
          {product?.original_price && product.original_price !== product.price && (
            <span className="text-sm line-through" style={{ color: '#6a6a8a' }}>
              {product.original_price}
            </span>
          )}
        </div>

        <StarRating rating={product?.rating ?? ''} />

        {Array.isArray(product?.features) && product.features.length > 0 && (
          <ul className="space-y-1.5 mt-1" aria-label="Product features">
            {product.features.map((feature, fi) => (
              <li key={fi} className="flex items-start gap-2 text-sm" style={{ color: '#c0c0d0' }}>
                <FaCheck className="mt-0.5 shrink-0" size={12} color="#4ade80" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex gap-3 mt-2">
          <Button
            onClick={(e) => { e.stopPropagation(); onAddToCart() }}
            className="flex-1 font-semibold text-sm py-5 rounded-lg transition-all duration-200"
            style={{ background: '#e94560', color: '#ffffff' }}
            aria-label={`Add ${product?.name ?? 'product'} to cart`}
          >
            <FaShoppingCart className="mr-2" size={14} />
            Add to Cart
          </Button>
          <Button
            onClick={(e) => { e.stopPropagation(); onSelect() }}
            variant="outline"
            className="font-semibold text-sm py-5 rounded-lg"
            style={{ borderColor: '#3a3a5a', color: '#c0c0d0', background: 'transparent' }}
            aria-label={`View details for ${product?.name ?? 'product'}`}
          >
            <FaChevronRight size={12} className="mr-1" />
            Details
          </Button>
        </div>
      </div>
    </article>
  )
}

function CartItemCard({
  item,
  onRemove,
}: {
  item: CartItem
  onRemove: () => void
}) {
  return (
    <div
      className="flex items-center justify-between p-4 rounded-lg"
      style={{ background: '#1a1a2e', border: '1px solid #2a2a4a' }}
      aria-label={`Cart item: ${item?.name ?? 'Unknown'}, Quantity: ${item?.quantity ?? '0'}, Price: ${item?.price ?? '$0'}`}
    >
      <div className="flex-1 min-w-0">
        <h4 className="font-semibold text-sm truncate" style={{ color: '#ffffff' }}>
          {item?.name ?? 'Unknown Item'}
        </h4>
        <div className="flex items-center gap-3 mt-1">
          <span className="text-sm" style={{ color: '#a0a0b0' }}>
            Qty: {item?.quantity ?? '0'}
          </span>
          <span className="text-sm font-semibold" style={{ color: '#e94560' }}>
            {item?.price ?? '$0.00'}
          </span>
        </div>
      </div>
      <Button
        onClick={onRemove}
        variant="ghost"
        className="p-2 rounded-lg"
        style={{ color: '#e94560' }}
        aria-label={`Remove ${item?.name ?? 'item'} from cart`}
      >
        <FaTrash size={16} />
      </Button>
    </div>
  )
}

// ============================================
// Main Page Component
// ============================================

export default function Page() {
  // --- State ---
  const [currentView, setCurrentView] = useState<ViewType>('home')
  const [products, setProducts] = useState<Product[]>([])
  const [currentProductIndex, setCurrentProductIndex] = useState(0)
  const [cart, setCart] = useState<CartData>({ items: [], total: '$0.00' })
  const [isListening, setIsListening] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isBlinkDetectionActive, setIsBlinkDetectionActive] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [sessionId] = useState(() => 'session_' + Math.random().toString(36).substring(2, 11))
  const [searchQuery, setSearchQuery] = useState('')
  const [voiceTranscript, setVoiceTranscript] = useState('')
  const [agentMessage, setAgentMessage] = useState('')
  const [navigationHint, setNavigationHint] = useState('')
  const [showSampleData, setShowSampleData] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  const [checkoutStep, setCheckoutStep] = useState(0)
  const [responseHistory, setResponseHistory] = useState<string[]>([])
  const [speechSupported, setSpeechSupported] = useState(true)
  const [recognitionSupported, setRecognitionSupported] = useState(true)

  const videoRef = useRef<HTMLVideoElement>(null)
  const recognitionRef = useRef<any>(null)
  const mainRef = useRef<HTMLDivElement>(null)

  // --- Speech Synthesis ---
  const speak = useCallback((text: string) => {
    if (!text) return
    try {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel()
        const utterance = new SpeechSynthesisUtterance(text)
        utterance.rate = 0.9
        utterance.pitch = 1.0
        utterance.volume = 1.0
        utterance.onstart = () => setIsSpeaking(true)
        utterance.onend = () => setIsSpeaking(false)
        utterance.onerror = () => setIsSpeaking(false)
        window.speechSynthesis.speak(utterance)
      }
    } catch {
      setSpeechSupported(false)
    }
  }, [])

  // --- Agent Call ---
  const handleAgentCall = useCallback(async (userMessage: string) => {
    setIsLoading(true)
    setActiveAgentId(AGENT_ID)
    setStatusMessage('Processing your request...')
    speak('Processing your request. Please wait.')

    try {
      const result = await callAIAgent(userMessage, AGENT_ID, { session_id: sessionId })

      if (result?.success) {
        const rawResult = result?.response?.result
        let parsed: Partial<AgentResponse> = {}

        if (typeof rawResult === 'string') {
          try {
            parsed = JSON.parse(rawResult)
          } catch {
            parsed = { message: rawResult, action: 'text' }
          }
        } else if (rawResult && typeof rawResult === 'object') {
          parsed = rawResult as Partial<AgentResponse>
        } else if (result?.response?.message) {
          parsed = { message: result.response.message, action: 'text' }
        }

        // Update message
        if (parsed.message) {
          setAgentMessage(parsed.message)
          setResponseHistory((prev) => [...prev.slice(-9), parsed.message as string])
        }

        // Update navigation hint
        if (parsed.navigation_hint) {
          setNavigationHint(parsed.navigation_hint)
        }

        // Handle by action type
        const action = parsed.action ?? ''

        if (action === 'search_results' && Array.isArray(parsed.products) && parsed.products.length > 0) {
          setProducts(parsed.products)
          setCurrentProductIndex(0)
          setCurrentView('products')
          speak('You have landed on your requested page. ' + (parsed.message ?? ''))
        } else if (action === 'product_detail') {
          if (Array.isArray(parsed.products) && parsed.products.length > 0) {
            setProducts(parsed.products)
          }
          setCurrentView('product_detail')
          speak(parsed.message ?? 'Here are the product details.')
        } else if (action === 'cart_update') {
          if (parsed.cart) {
            setCart({
              items: Array.isArray(parsed.cart?.items) ? parsed.cart.items : [],
              total: parsed.cart?.total ?? '$0.00',
            })
          }
          speak(parsed.message ?? 'Your cart has been updated.')
        } else if (action === 'checkout_guide') {
          setCurrentView('checkout')
          speak(parsed.message ?? 'Starting checkout process.')
        } else if (action === 'help') {
          speak(parsed.message ?? 'Here are the available commands.')
        } else if (action === 'greeting') {
          speak(parsed.message ?? 'Welcome to AccessShop.')
        } else if (action === 'error') {
          speak(parsed.message ?? 'An error occurred. Please try again.')
        } else if (parsed.message) {
          speak(parsed.message)
        }

        setStatusMessage('')
      } else {
        const errMsg = result?.error ?? 'Failed to get response'
        setStatusMessage(errMsg)
        speak('Sorry, I encountered an error. Please try again.')
      }
    } catch (err) {
      setStatusMessage('Network error. Please try again.')
      speak('Sorry, I encountered a network error. Please try again.')
    } finally {
      setIsLoading(false)
      setActiveAgentId(null)
    }
  }, [sessionId, speak])

  // --- Voice Recognition ---
  const startListening = useCallback(() => {
    try {
      if (typeof window === 'undefined') return
      const SpeechRecognitionAPI = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      if (!SpeechRecognitionAPI) {
        setRecognitionSupported(false)
        setStatusMessage('Speech recognition not supported in this browser.')
        return
      }

      if (recognitionRef.current) {
        recognitionRef.current.stop()
      }

      const recognition = new SpeechRecognitionAPI()
      recognition.continuous = false
      recognition.interimResults = true
      recognition.lang = 'en-US'

      recognition.onstart = () => {
        setIsListening(true)
        setVoiceTranscript('')
      }

      recognition.onresult = (event: any) => {
        let transcript = ''
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript
        }
        setVoiceTranscript(transcript)

        if (event.results[event.results.length - 1].isFinal) {
          processVoiceCommand(transcript)
        }
      }

      recognition.onerror = () => {
        setIsListening(false)
      }

      recognition.onend = () => {
        setIsListening(false)
      }

      recognitionRef.current = recognition
      recognition.start()
    } catch {
      setRecognitionSupported(false)
    }
  }, [])

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop()
      setIsListening(false)
    }
  }, [])

  // --- Voice Command Processing ---
  const processVoiceCommand = useCallback((transcript: string) => {
    const lower = transcript.toLowerCase().trim()

    if (lower.includes('next product') || lower.includes('next item')) {
      setCurrentProductIndex((prev) => {
        const next = prev + 1
        if (next < products.length) {
          const product = products[next]
          if (product) {
            speak(`Next product: ${product.name}. Price: ${product.price}. Rating: ${product.rating}.`)
          }
          return next
        } else {
          speak("You are at the last product. Say 'first product' to go back to the beginning.")
          return prev
        }
      })
    } else if (lower.includes('previous product') || lower.includes('previous item')) {
      setCurrentProductIndex((prev) => {
        const next = prev - 1
        if (next >= 0) {
          const product = products[next]
          if (product) {
            speak(`Previous product: ${product.name}. Price: ${product.price}. Rating: ${product.rating}.`)
          }
          return next
        } else {
          speak('You are at the first product.')
          return prev
        }
      })
    } else if (lower.includes('first product')) {
      setCurrentProductIndex(0)
      if (products.length > 0 && products[0]) {
        speak(`First product: ${products[0].name}. Price: ${products[0].price}.`)
      }
    } else if (lower.includes('add to cart')) {
      if (products.length > 0 && products[currentProductIndex]) {
        handleAgentCall(`Add ${products[currentProductIndex].name} to my cart`)
      } else {
        speak('No product selected to add to cart.')
      }
    } else if (lower.includes('remove') && (lower.includes('cart') || lower.includes('item'))) {
      handleAgentCall(`Remove item from cart: ${transcript}`)
    } else if (lower.includes('view cart') || lower.includes('show cart') || lower.includes('open cart')) {
      handleTripleBlink()
    } else if (lower.includes('checkout') || lower.includes('check out')) {
      setCurrentView('checkout')
      setCheckoutStep(0)
      speak('Starting checkout process. Please confirm your order.')
    } else if (lower.includes('go back') || lower.includes('go home') || lower.includes('back')) {
      handleEyesClosed()
    } else if (lower.includes('help') || lower.includes('commands')) {
      speak('Available commands: Search for a product by saying its name. Say next product to browse. Say add to cart. Say view cart. Say checkout. Say go back. Say help.')
    } else if (lower.includes('describe') || lower.includes('details') || lower.includes('tell me about')) {
      handleDoubleBlink()
    } else {
      // Treat as a product search
      handleAgentCall(transcript)
    }
  }, [products, currentProductIndex, handleAgentCall, speak])

  // --- Blink Action Handlers ---
  const handleSingleBlink = useCallback(() => {
    if (!isListening) {
      startListening()
      speak('Microphone activated. What would you like to search for?')
    } else {
      stopListening()
      speak('Microphone deactivated.')
    }
  }, [isListening, startListening, stopListening, speak])

  const handleDoubleBlink = useCallback(() => {
    if (currentView === 'products' && products.length > 0) {
      const product = products[currentProductIndex]
      if (product) {
        const details = `${product.name}. Price: ${product.price}. Original price: ${product.original_price}. Rating: ${product.rating}. Availability: ${product.availability}. ${Array.isArray(product.features) ? 'Features: ' + product.features.join('. ') : ''}`
        speak(details)
        setCurrentView('product_detail')
      }
    } else if (currentView === 'home') {
      speak('You are on the home page. Single blink to activate microphone and search for products.')
    } else if (currentView === 'cart') {
      const itemCount = Array.isArray(cart?.items) ? cart.items.length : 0
      if (itemCount > 0) {
        const itemList = cart.items.map((i) => `${i?.name ?? 'Unknown'}, quantity ${i?.quantity ?? '0'}, price ${i?.price ?? '$0'}`).join('. ')
        speak(`Your cart has ${itemCount} items. ${itemList}. Total: ${cart?.total ?? '$0'}.`)
      } else {
        speak('Your cart is empty.')
      }
    }
  }, [currentView, products, currentProductIndex, cart, speak])

  const handleTripleBlink = useCallback(() => {
    setCurrentView('cart')
    const itemCount = Array.isArray(cart?.items) ? cart.items.length : 0
    if (itemCount > 0) {
      speak(`Opening your cart. You have ${itemCount} items. Total: ${cart?.total ?? '$0.00'}`)
    } else {
      speak('Your cart is empty. Search for products to add items.')
    }
  }, [cart, speak])

  const handleEyesClosed = useCallback(() => {
    if (currentView === 'checkout') {
      setCurrentView('cart')
    } else if (currentView === 'cart') {
      setCurrentView(products.length > 0 ? 'products' : 'home')
    } else if (currentView === 'product_detail') {
      setCurrentView('products')
    } else if (currentView === 'products') {
      setCurrentView('home')
    }
    speak('Navigated back.')
  }, [currentView, products, speak])

  // --- Camera Setup ---
  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 160, height: 120 } })
      setCameraStream(stream)
      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }
      setIsBlinkDetectionActive(true)
      speak('Camera activated. Blink detection is now active.')
    } catch {
      setStatusMessage('Camera access denied. Use the blink simulation buttons instead.')
    }
  }, [speak])

  const stopCamera = useCallback(() => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop())
      setCameraStream(null)
    }
    setIsBlinkDetectionActive(false)
  }, [cameraStream])

  // --- Sample Data Toggle ---
  useEffect(() => {
    if (showSampleData) {
      setProducts(SAMPLE_PRODUCTS)
      setCart(SAMPLE_CART)
      setCurrentView('products')
      setAgentMessage('Found 3 products matching your search. Use next and previous to browse. Double blink for details.')
      setNavigationHint("Say 'next product' to browse, 'add to cart' to add, or 'details' for more info.")
      setCurrentProductIndex(0)
    } else {
      setProducts([])
      setCart({ items: [], total: '$0.00' })
      setCurrentView('home')
      setAgentMessage('')
      setNavigationHint('')
      setCurrentProductIndex(0)
    }
  }, [showSampleData])

  // --- Welcome Speech ---
  useEffect(() => {
    const timer = setTimeout(() => {
      speak('Welcome to AccessShop, your voice-powered shopping assistant. Single blink or press the microphone button to start searching. You can also use the blink simulation buttons at the bottom of the screen.')
    }, 1500)
    return () => {
      clearTimeout(timer)
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel()
      }
    }
  }, [speak])

  // --- Cleanup ---
  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach((track) => track.stop())
      }
      if (recognitionRef.current) {
        recognitionRef.current.stop()
      }
    }
  }, [cameraStream])

  // --- Camera Video Ref Update ---
  useEffect(() => {
    if (videoRef.current && cameraStream) {
      videoRef.current.srcObject = cameraStream
    }
  }, [cameraStream])

  // --- Search Handler ---
  const handleSearch = useCallback(() => {
    if (searchQuery.trim()) {
      handleAgentCall(`Search for ${searchQuery.trim()}`)
      setSearchQuery('')
    }
  }, [searchQuery, handleAgentCall])

  // --- View Labels ---
  const viewLabel = currentView === 'home' ? 'Home' : currentView === 'products' ? 'Browsing' : currentView === 'product_detail' ? 'Product Detail' : currentView === 'cart' ? 'Cart' : 'Checkout'

  // ============================================
  // Render
  // ============================================
  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col" style={{ background: '#0a0a0a', color: '#ffffff', fontFamily: 'system-ui, sans-serif', fontSize: '18px', lineHeight: '1.6' }}>
        {/* Skip Link */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:text-sm focus:font-semibold"
          style={{ background: '#fbbf24', color: '#0a0a0a' }}
        >
          Skip to main content
        </a>

        {/* ===== HEADER ===== */}
        <header
          className="sticky top-0 z-40 px-4 py-3 flex items-center justify-between"
          style={{ background: '#0d0d1a', borderBottom: '1px solid #2a2a4a' }}
          role="banner"
        >
          <div className="flex items-center gap-3">
            <FaAccessibleIcon size={28} color="#e94560" aria-hidden="true" />
            <div>
              <h1 className="text-xl font-bold tracking-tight" style={{ color: '#ffffff' }}>
                AccessShop
              </h1>
              <p className="text-xs" style={{ color: '#6a6a8a' }}>
                Voice-Powered Shopping
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Status indicators */}
            <div className="hidden sm:flex items-center gap-4">
              <StatusIndicator active={isBlinkDetectionActive} label="Blink" />
              <StatusIndicator active={isListening} label="Mic" />
              <StatusIndicator active={isSpeaking} label="TTS" />
            </div>

            {/* Sample Data Toggle */}
            <div className="flex items-center gap-2">
              <label htmlFor="sample-toggle" className="text-xs font-medium" style={{ color: '#a0a0b0' }}>
                Sample Data
              </label>
              <Switch
                id="sample-toggle"
                checked={showSampleData}
                onCheckedChange={setShowSampleData}
                aria-label="Toggle sample data"
              />
            </div>

            {/* Cart Button */}
            <Button
              onClick={handleTripleBlink}
              variant="ghost"
              className="relative p-2.5 rounded-lg"
              style={{ color: '#ffffff' }}
              aria-label={`View cart. ${Array.isArray(cart?.items) ? cart.items.length : 0} items`}
            >
              <BsCart3 size={22} />
              {Array.isArray(cart?.items) && cart.items.length > 0 && (
                <span
                  className="absolute -top-1 -right-1 w-5 h-5 rounded-full text-xs font-bold flex items-center justify-center"
                  style={{ background: '#e94560', color: '#ffffff' }}
                >
                  {cart.items.length}
                </span>
              )}
            </Button>
          </div>
        </header>

        {/* ===== STATUS BAR ===== */}
        <div
          className="px-4 py-2 flex items-center justify-between flex-wrap gap-2"
          style={{ background: '#111122', borderBottom: '1px solid #1a1a3a' }}
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center gap-3">
            <Badge
              className="text-xs font-semibold px-2.5 py-0.5 rounded-full"
              style={{ background: 'rgba(233,69,96,0.15)', color: '#e94560', border: '1px solid rgba(233,69,96,0.3)' }}
            >
              {viewLabel}
            </Badge>
            {isLoading && (
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: '#e94560', borderTopColor: 'transparent' }} />
                <span className="text-xs" style={{ color: '#a0a0b0' }}>Processing...</span>
              </div>
            )}
            {isSpeaking && <SpeechWaveform active={true} />}
          </div>
          <div className="flex items-center gap-2 sm:hidden">
            <StatusIndicator active={isBlinkDetectionActive} label="Blink" />
            <StatusIndicator active={isListening} label="Mic" />
          </div>
        </div>

        {/* ===== VOICE TRANSCRIPT BAR ===== */}
        {(voiceTranscript || isListening) && (
          <div
            className="px-4 py-2 flex items-center gap-3"
            style={{ background: '#0d1525', borderBottom: '1px solid #1a2a4a' }}
            role="status"
            aria-live="assertive"
            aria-label="Voice input"
          >
            <BiMicrophone size={18} color={isListening ? '#4ade80' : '#6a6a8a'} className={isListening ? 'animate-pulse' : ''} />
            <span className="text-sm" style={{ color: isListening ? '#4ade80' : '#a0a0b0' }}>
              {voiceTranscript || 'Listening...'}
            </span>
          </div>
        )}

        {/* ===== AGENT MESSAGE ===== */}
        {agentMessage && (
          <div
            className="px-4 py-3 flex items-start gap-3"
            style={{ background: '#111128', borderBottom: '1px solid #1a1a3a' }}
            role="status"
            aria-live="polite"
          >
            <MdRecordVoiceOver size={20} color="#e94560" className="shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm" style={{ color: '#d0d0e0' }}>{agentMessage}</p>
              {navigationHint && (
                <p className="text-xs mt-1" style={{ color: '#6a6a8a' }}>
                  {navigationHint}
                </p>
              )}
            </div>
            <Button
              onClick={() => speak(agentMessage)}
              variant="ghost"
              className="p-1.5 rounded-lg shrink-0"
              aria-label="Replay message"
            >
              <FaVolumeUp size={16} color="#a0a0b0" />
            </Button>
          </div>
        )}

        {/* ===== STATUS MESSAGE ===== */}
        {statusMessage && (
          <div
            className="px-4 py-2"
            style={{ background: 'rgba(233,69,96,0.1)', borderBottom: '1px solid rgba(233,69,96,0.2)' }}
            role="alert"
            aria-live="assertive"
          >
            <p className="text-sm" style={{ color: '#e94560' }}>{statusMessage}</p>
          </div>
        )}

        {/* ===== MAIN CONTENT ===== */}
        <main
          id="main-content"
          ref={mainRef}
          className="flex-1 overflow-y-auto pb-48"
          role="main"
          aria-label="Main content area"
        >
          {/* ===== HOME VIEW ===== */}
          {currentView === 'home' && (
            <section className="px-4 py-8 max-w-2xl mx-auto" aria-label="Welcome screen">
              <div className="text-center mb-8">
                <div className="inline-flex items-center justify-center w-20 h-20 rounded-full mb-4" style={{ background: 'rgba(233,69,96,0.15)' }}>
                  <MdAccessibility size={40} color="#e94560" />
                </div>
                <h2 className="text-3xl font-bold mb-2" style={{ color: '#ffffff' }}>
                  Welcome to AccessShop
                </h2>
                <p className="text-lg" style={{ color: '#a0a0b0' }}>
                  Your Voice-Powered Shopping Assistant
                </p>
              </div>

              {/* Search Bar */}
              <div className="flex gap-2 mb-8">
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleSearch() }}
                  placeholder="Search for products... (e.g., wireless headphones)"
                  className="flex-1 py-6 text-base rounded-xl"
                  style={{ background: '#1a1a2e', border: '2px solid #2a2a4a', color: '#ffffff' }}
                  aria-label="Search for products"
                />
                <Button
                  onClick={handleSearch}
                  disabled={isLoading || !searchQuery.trim()}
                  className="px-6 py-6 rounded-xl font-semibold"
                  style={{ background: '#e94560', color: '#ffffff' }}
                  aria-label="Search"
                >
                  <FaSearch size={18} />
                </Button>
              </div>

              {/* Microphone Button */}
              <div className="flex justify-center mb-8">
                <Button
                  onClick={handleSingleBlink}
                  className="w-20 h-20 rounded-full flex items-center justify-center transition-all duration-300"
                  style={{
                    background: isListening ? 'rgba(74,222,128,0.2)' : 'rgba(233,69,96,0.15)',
                    border: `3px solid ${isListening ? '#4ade80' : '#e94560'}`,
                    boxShadow: isListening ? '0 0 30px rgba(74,222,128,0.3)' : '0 0 20px rgba(233,69,96,0.2)',
                  }}
                  aria-label={isListening ? 'Stop listening' : 'Start voice search'}
                >
                  {isListening ? <BiMicrophone size={32} color="#4ade80" /> : <BiMicrophoneOff size={32} color="#e94560" />}
                </Button>
              </div>
              <p className="text-center text-sm mb-8" style={{ color: '#6a6a8a' }}>
                {isListening ? 'Listening... speak a product name to search' : 'Tap microphone or single blink to start voice search'}
              </p>

              {/* Blink Controls Guide */}
              <Card className="rounded-xl overflow-hidden" style={{ background: '#1a1a2e', border: '1px solid #2a2a4a' }}>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg font-bold flex items-center gap-2" style={{ color: '#ffffff' }}>
                    <BsEyeFill size={20} color="#fbbf24" />
                    Blink Controls Guide
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-start gap-3 p-3 rounded-lg" style={{ background: '#111122' }}>
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'rgba(251,191,36,0.15)' }}>
                      <FaEye size={18} color="#fbbf24" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm" style={{ color: '#ffffff' }}>Single Blink</h4>
                      <p className="text-sm" style={{ color: '#a0a0b0' }}>Toggle microphone on/off for voice commands</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-3 rounded-lg" style={{ background: '#111122' }}>
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'rgba(74,222,128,0.15)' }}>
                      <FaEye size={18} color="#4ade80" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm" style={{ color: '#ffffff' }}>Double Blink</h4>
                      <p className="text-sm" style={{ color: '#a0a0b0' }}>Read full product details aloud</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-3 rounded-lg" style={{ background: '#111122' }}>
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'rgba(96,165,250,0.15)' }}>
                      <FaEye size={18} color="#60a5fa" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm" style={{ color: '#ffffff' }}>Triple Blink</h4>
                      <p className="text-sm" style={{ color: '#a0a0b0' }}>Open your shopping cart</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-3 rounded-lg" style={{ background: '#111122' }}>
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'rgba(233,69,96,0.15)' }}>
                      <FaEyeSlash size={18} color="#e94560" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm" style={{ color: '#ffffff' }}>Eyes Closed (3s)</h4>
                      <p className="text-sm" style={{ color: '#a0a0b0' }}>Navigate back to previous screen</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Voice Commands */}
              <Card className="rounded-xl overflow-hidden mt-4" style={{ background: '#1a1a2e', border: '1px solid #2a2a4a' }}>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg font-bold flex items-center gap-2" style={{ color: '#ffffff' }}>
                    <FaMicrophone size={18} color="#4ade80" />
                    Voice Commands
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      '"Search for [product name]"',
                      '"Next product"',
                      '"Previous product"',
                      '"Add to cart"',
                      '"View cart"',
                      '"Checkout"',
                      '"Go back"',
                      '"Help"',
                    ].map((cmd, i) => (
                      <div key={i} className="flex items-center gap-2 p-2 rounded-lg" style={{ background: '#111122' }}>
                        <FaChevronRight size={10} color="#4ade80" />
                        <span className="text-sm" style={{ color: '#c0c0d0' }}>{cmd}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </section>
          )}

          {/* ===== PRODUCTS VIEW ===== */}
          {currentView === 'products' && (
            <section className="px-4 py-6 max-w-2xl mx-auto" aria-label="Product search results">
              {/* Back and search */}
              <div className="flex items-center gap-3 mb-4">
                <Button
                  onClick={handleEyesClosed}
                  variant="ghost"
                  className="p-2.5 rounded-lg"
                  style={{ color: '#a0a0b0', border: '1px solid #2a2a4a' }}
                  aria-label="Go back to home"
                >
                  <FaArrowLeft size={16} />
                </Button>
                <div className="flex flex-1 gap-2">
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleSearch() }}
                    placeholder="Search products..."
                    className="flex-1 py-5 text-base rounded-xl"
                    style={{ background: '#1a1a2e', border: '2px solid #2a2a4a', color: '#ffffff' }}
                    aria-label="Search for products"
                  />
                  <Button
                    onClick={handleSearch}
                    disabled={isLoading || !searchQuery.trim()}
                    className="px-5 py-5 rounded-xl"
                    style={{ background: '#e94560', color: '#ffffff' }}
                    aria-label="Search"
                  >
                    <FaSearch size={16} />
                  </Button>
                </div>
              </div>

              {/* Product Count */}
              <div className="flex items-center justify-between mb-4">
                <p className="text-sm font-medium" style={{ color: '#a0a0b0' }}>
                  {products.length} product{products.length !== 1 ? 's' : ''} found
                </p>
                <p className="text-sm" style={{ color: '#6a6a8a' }}>
                  Viewing {currentProductIndex + 1} of {products.length}
                </p>
              </div>

              {/* Navigation Buttons */}
              <div className="flex gap-2 mb-4">
                <Button
                  onClick={() => {
                    if (currentProductIndex > 0) {
                      const prev = currentProductIndex - 1
                      setCurrentProductIndex(prev)
                      if (products[prev]) {
                        speak(`Previous product: ${products[prev].name}. Price: ${products[prev].price}.`)
                      }
                    }
                  }}
                  disabled={currentProductIndex <= 0}
                  className="flex-1 py-5 rounded-lg font-semibold text-sm"
                  style={{ background: '#16213e', color: currentProductIndex <= 0 ? '#4a4a6a' : '#ffffff', border: '1px solid #2a2a4a' }}
                  aria-label="Previous product"
                >
                  <FaChevronLeft size={14} className="mr-2" />
                  Previous
                </Button>
                <Button
                  onClick={() => {
                    if (currentProductIndex < products.length - 1) {
                      const next = currentProductIndex + 1
                      setCurrentProductIndex(next)
                      if (products[next]) {
                        speak(`Next product: ${products[next].name}. Price: ${products[next].price}.`)
                      }
                    }
                  }}
                  disabled={currentProductIndex >= products.length - 1}
                  className="flex-1 py-5 rounded-lg font-semibold text-sm"
                  style={{ background: '#16213e', color: currentProductIndex >= products.length - 1 ? '#4a4a6a' : '#ffffff', border: '1px solid #2a2a4a' }}
                  aria-label="Next product"
                >
                  Next
                  <FaChevronRight size={14} className="ml-2" />
                </Button>
              </div>

              {/* Product List */}
              <div className="space-y-4" role="list" aria-label="Products list">
                {products.map((product, index) => (
                  <ProductCard
                    key={index}
                    product={product}
                    index={index}
                    isFocused={index === currentProductIndex}
                    onSelect={() => {
                      setCurrentProductIndex(index)
                      setCurrentView('product_detail')
                      if (product) {
                        speak(`Viewing details for ${product.name}. Price: ${product.price}. Rating: ${product.rating}.`)
                      }
                    }}
                    onAddToCart={() => {
                      if (product?.name) {
                        handleAgentCall(`Add ${product.name} to my cart`)
                      }
                    }}
                  />
                ))}
              </div>

              {products.length === 0 && (
                <div className="text-center py-12">
                  <FaSearch size={40} color="#2a2a4a" className="mx-auto mb-4" />
                  <p className="text-lg font-semibold" style={{ color: '#6a6a8a' }}>No products found</p>
                  <p className="text-sm mt-1" style={{ color: '#4a4a6a' }}>Try searching for something else</p>
                </div>
              )}
            </section>
          )}

          {/* ===== PRODUCT DETAIL VIEW ===== */}
          {currentView === 'product_detail' && (
            <section className="px-4 py-6 max-w-2xl mx-auto" aria-label="Product details">
              <Button
                onClick={() => { setCurrentView('products'); speak('Back to product list.') }}
                variant="ghost"
                className="mb-4 p-2.5 rounded-lg"
                style={{ color: '#a0a0b0', border: '1px solid #2a2a4a' }}
                aria-label="Go back to products"
              >
                <FaArrowLeft size={16} className="mr-2" />
                Back to results
              </Button>

              {products[currentProductIndex] ? (
                <div className="space-y-6">
                  {/* Product Header */}
                  <div className="p-6 rounded-xl" style={{ background: '#1a1a2e', border: '2px solid #fbbf24' }}>
                    <Badge
                      className="mb-3 text-xs px-2.5 py-0.5 rounded-full"
                      style={{
                        background: products[currentProductIndex]?.availability?.toLowerCase()?.includes('in stock') ? 'rgba(74,222,128,0.15)' : 'rgba(233,69,96,0.15)',
                        color: products[currentProductIndex]?.availability?.toLowerCase()?.includes('in stock') ? '#4ade80' : '#e94560',
                        border: `1px solid ${products[currentProductIndex]?.availability?.toLowerCase()?.includes('in stock') ? 'rgba(74,222,128,0.3)' : 'rgba(233,69,96,0.3)'}`,
                      }}
                    >
                      {products[currentProductIndex]?.availability ?? 'Unknown'}
                    </Badge>

                    <h2 className="text-2xl font-bold mb-3" style={{ color: '#ffffff' }}>
                      {products[currentProductIndex]?.name ?? 'Unknown Product'}
                    </h2>

                    <p className="text-sm italic mb-4" style={{ color: '#8a8aa0' }}>
                      {products[currentProductIndex]?.image_description ?? ''}
                    </p>

                    <div className="flex items-baseline gap-4 mb-3">
                      <span className="text-3xl font-bold" style={{ color: '#e94560' }}>
                        {products[currentProductIndex]?.price ?? '$0.00'}
                      </span>
                      {products[currentProductIndex]?.original_price && products[currentProductIndex].original_price !== products[currentProductIndex].price && (
                        <span className="text-lg line-through" style={{ color: '#6a6a8a' }}>
                          {products[currentProductIndex].original_price}
                        </span>
                      )}
                    </div>

                    <StarRating rating={products[currentProductIndex]?.rating ?? ''} />
                  </div>

                  {/* Features */}
                  {Array.isArray(products[currentProductIndex]?.features) && products[currentProductIndex].features.length > 0 && (
                    <Card className="rounded-xl" style={{ background: '#1a1a2e', border: '1px solid #2a2a4a' }}>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-lg font-bold" style={{ color: '#ffffff' }}>
                          Features
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="space-y-3" aria-label="Product features">
                          {products[currentProductIndex].features.map((feature, fi) => (
                            <li key={fi} className="flex items-start gap-3 p-3 rounded-lg" style={{ background: '#111122' }}>
                              <FaCheck className="mt-0.5 shrink-0" size={14} color="#4ade80" />
                              <span className="text-sm" style={{ color: '#d0d0e0' }}>{feature}</span>
                            </li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  )}

                  {/* Action Buttons */}
                  <div className="flex gap-3">
                    <Button
                      onClick={() => {
                        if (products[currentProductIndex]?.name) {
                          handleAgentCall(`Add ${products[currentProductIndex].name} to my cart`)
                        }
                      }}
                      disabled={isLoading}
                      className="flex-1 py-6 rounded-xl font-semibold text-lg"
                      style={{ background: '#e94560', color: '#ffffff' }}
                      aria-label="Add to cart"
                    >
                      {isLoading ? (
                        <div className="flex items-center gap-2">
                          <div className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: '#ffffff', borderTopColor: 'transparent' }} />
                          Adding...
                        </div>
                      ) : (
                        <>
                          <FaShoppingCart className="mr-2" size={18} />
                          Add to Cart
                        </>
                      )}
                    </Button>
                    <Button
                      onClick={() => {
                        const p = products[currentProductIndex]
                        if (p) {
                          const details = `${p.name}. Price: ${p.price}. Original price: ${p.original_price}. Rating: ${p.rating}. Availability: ${p.availability}. ${Array.isArray(p.features) ? 'Features: ' + p.features.join('. ') : ''}`
                          speak(details)
                        }
                      }}
                      variant="outline"
                      className="py-6 px-5 rounded-xl"
                      style={{ borderColor: '#3a3a5a', color: '#c0c0d0', background: 'transparent' }}
                      aria-label="Read product details aloud"
                    >
                      <FaVolumeUp size={18} />
                    </Button>
                  </div>

                  {/* Navigation between products */}
                  <div className="flex gap-3">
                    <Button
                      onClick={() => {
                        if (currentProductIndex > 0) {
                          setCurrentProductIndex((p) => p - 1)
                          const prev = products[currentProductIndex - 1]
                          if (prev) speak(`Previous product: ${prev.name}. Price: ${prev.price}.`)
                        }
                      }}
                      disabled={currentProductIndex <= 0}
                      className="flex-1 py-5 rounded-lg"
                      style={{ background: '#16213e', color: currentProductIndex <= 0 ? '#4a4a6a' : '#ffffff', border: '1px solid #2a2a4a' }}
                      aria-label="Previous product"
                    >
                      <FaChevronLeft size={14} className="mr-2" />
                      Previous Product
                    </Button>
                    <Button
                      onClick={() => {
                        if (currentProductIndex < products.length - 1) {
                          setCurrentProductIndex((p) => p + 1)
                          const next = products[currentProductIndex + 1]
                          if (next) speak(`Next product: ${next.name}. Price: ${next.price}.`)
                        }
                      }}
                      disabled={currentProductIndex >= products.length - 1}
                      className="flex-1 py-5 rounded-lg"
                      style={{ background: '#16213e', color: currentProductIndex >= products.length - 1 ? '#4a4a6a' : '#ffffff', border: '1px solid #2a2a4a' }}
                      aria-label="Next product"
                    >
                      Next Product
                      <FaChevronRight size={14} className="ml-2" />
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-12">
                  <p className="text-lg" style={{ color: '#6a6a8a' }}>No product selected</p>
                </div>
              )}
            </section>
          )}

          {/* ===== CART VIEW ===== */}
          {currentView === 'cart' && (
            <section className="px-4 py-6 max-w-2xl mx-auto" aria-label="Shopping cart">
              <div className="flex items-center gap-3 mb-6">
                <Button
                  onClick={handleEyesClosed}
                  variant="ghost"
                  className="p-2.5 rounded-lg"
                  style={{ color: '#a0a0b0', border: '1px solid #2a2a4a' }}
                  aria-label="Go back"
                >
                  <FaArrowLeft size={16} />
                </Button>
                <h2 className="text-2xl font-bold" style={{ color: '#ffffff' }}>
                  <BsCart3 className="inline mr-2" size={24} />
                  Shopping Cart
                </h2>
              </div>

              {Array.isArray(cart?.items) && cart.items.length > 0 ? (
                <div className="space-y-4">
                  {/* Cart Items */}
                  <div className="space-y-3" role="list" aria-label="Cart items">
                    {cart.items.map((item, index) => (
                      <CartItemCard
                        key={index}
                        item={item}
                        onRemove={() => {
                          if (item?.name) {
                            handleAgentCall(`Remove ${item.name} from my cart`)
                          }
                        }}
                      />
                    ))}
                  </div>

                  {/* Separator */}
                  <Separator style={{ background: '#2a2a4a' }} />

                  {/* Total */}
                  <div className="flex items-center justify-between p-5 rounded-xl" style={{ background: '#1a1a2e', border: '2px solid #2a2a4a' }}>
                    <span className="text-lg font-semibold" style={{ color: '#a0a0b0' }}>Total</span>
                    <span className="text-2xl font-bold" style={{ color: '#e94560' }}>
                      {cart?.total ?? '$0.00'}
                    </span>
                  </div>

                  {/* Checkout Button */}
                  <Button
                    onClick={() => {
                      setCurrentView('checkout')
                      setCheckoutStep(0)
                      speak('Starting checkout. Please review your order and confirm.')
                    }}
                    className="w-full py-6 rounded-xl font-semibold text-lg"
                    style={{ background: '#e94560', color: '#ffffff' }}
                    aria-label="Proceed to checkout"
                  >
                    <BsCreditCard2Front className="mr-2" size={20} />
                    Proceed to Checkout
                  </Button>

                  {/* Read Cart Aloud */}
                  <Button
                    onClick={() => {
                      const itemCount = cart.items.length
                      const itemList = cart.items.map((i) => `${i?.name ?? 'Unknown'}, quantity ${i?.quantity ?? '0'}, price ${i?.price ?? '$0'}`).join('. ')
                      speak(`Your cart has ${itemCount} items. ${itemList}. Total: ${cart?.total ?? '$0.00'}.`)
                    }}
                    variant="outline"
                    className="w-full py-5 rounded-xl font-semibold"
                    style={{ borderColor: '#3a3a5a', color: '#c0c0d0', background: 'transparent' }}
                    aria-label="Read cart contents aloud"
                  >
                    <FaVolumeUp className="mr-2" size={16} />
                    Read Cart Aloud
                  </Button>
                </div>
              ) : (
                <div className="text-center py-16">
                  <div className="inline-flex items-center justify-center w-20 h-20 rounded-full mb-4" style={{ background: 'rgba(42,42,74,0.5)' }}>
                    <BsCart3 size={36} color="#4a4a6a" />
                  </div>
                  <p className="text-xl font-semibold mb-2" style={{ color: '#6a6a8a' }}>Your cart is empty</p>
                  <p className="text-sm mb-6" style={{ color: '#4a4a6a' }}>Search for products to start shopping</p>
                  <Button
                    onClick={() => { setCurrentView('home'); speak('Going to home page to search for products.') }}
                    className="py-5 px-8 rounded-xl font-semibold"
                    style={{ background: '#e94560', color: '#ffffff' }}
                    aria-label="Start shopping"
                  >
                    <FaSearch className="mr-2" size={16} />
                    Start Shopping
                  </Button>
                </div>
              )}
            </section>
          )}

          {/* ===== CHECKOUT VIEW ===== */}
          {currentView === 'checkout' && (
            <section className="px-4 py-6 max-w-2xl mx-auto" aria-label="Checkout">
              <div className="flex items-center gap-3 mb-6">
                <Button
                  onClick={() => { setCurrentView('cart'); speak('Going back to cart.') }}
                  variant="ghost"
                  className="p-2.5 rounded-lg"
                  style={{ color: '#a0a0b0', border: '1px solid #2a2a4a' }}
                  aria-label="Go back to cart"
                >
                  <FaArrowLeft size={16} />
                </Button>
                <h2 className="text-2xl font-bold" style={{ color: '#ffffff' }}>
                  <FaCreditCard className="inline mr-2" size={22} />
                  Checkout
                </h2>
              </div>

              {/* Checkout Steps */}
              <div className="mb-6">
                <div className="flex items-center justify-between mb-2">
                  {['Review Order', 'Shipping', 'Payment', 'Confirm'].map((step, i) => (
                    <div key={i} className="flex flex-col items-center">
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold mb-1"
                        style={{
                          background: i <= checkoutStep ? '#e94560' : '#2a2a4a',
                          color: i <= checkoutStep ? '#ffffff' : '#6a6a8a',
                        }}
                      >
                        {i < checkoutStep ? <FaCheck size={14} /> : i + 1}
                      </div>
                      <span className="text-xs" style={{ color: i <= checkoutStep ? '#e94560' : '#6a6a8a' }}>
                        {step}
                      </span>
                    </div>
                  ))}
                </div>
                <Progress
                  value={(checkoutStep / 3) * 100}
                  className="h-1.5 rounded-full"
                  style={{ background: '#2a2a4a' }}
                />
              </div>

              {/* Step Content */}
              <Card className="rounded-xl" style={{ background: '#1a1a2e', border: '1px solid #2a2a4a' }}>
                <CardContent className="p-6">
                  {checkoutStep === 0 && (
                    <div role="region" aria-label="Order review">
                      <h3 className="text-lg font-bold mb-4" style={{ color: '#ffffff' }}>Review Your Order</h3>
                      {Array.isArray(cart?.items) && cart.items.length > 0 ? (
                        <div className="space-y-3 mb-4">
                          {cart.items.map((item, i) => (
                            <div key={i} className="flex justify-between p-3 rounded-lg" style={{ background: '#111122' }}>
                              <div>
                                <span className="text-sm font-semibold" style={{ color: '#ffffff' }}>{item?.name ?? 'Unknown'}</span>
                                <span className="text-sm ml-2" style={{ color: '#6a6a8a' }}>x{item?.quantity ?? '0'}</span>
                              </div>
                              <span className="text-sm font-semibold" style={{ color: '#e94560' }}>{item?.price ?? '$0'}</span>
                            </div>
                          ))}
                          <Separator style={{ background: '#2a2a4a' }} />
                          <div className="flex justify-between p-3">
                            <span className="font-semibold" style={{ color: '#a0a0b0' }}>Total</span>
                            <span className="text-xl font-bold" style={{ color: '#e94560' }}>{cart?.total ?? '$0.00'}</span>
                          </div>
                        </div>
                      ) : (
                        <p style={{ color: '#6a6a8a' }}>No items in cart.</p>
                      )}
                    </div>
                  )}

                  {checkoutStep === 1 && (
                    <div role="region" aria-label="Shipping information">
                      <h3 className="text-lg font-bold mb-4" style={{ color: '#ffffff' }}>Shipping Information</h3>
                      <p className="text-sm mb-4" style={{ color: '#a0a0b0' }}>
                        Tell the assistant your shipping details via voice, or enter them below.
                      </p>
                      <div className="space-y-3">
                        <Input placeholder="Full Name" className="py-5 rounded-lg" style={{ background: '#111122', border: '1px solid #2a2a4a', color: '#ffffff' }} aria-label="Full name" />
                        <Input placeholder="Address" className="py-5 rounded-lg" style={{ background: '#111122', border: '1px solid #2a2a4a', color: '#ffffff' }} aria-label="Address" />
                        <div className="flex gap-3">
                          <Input placeholder="City" className="flex-1 py-5 rounded-lg" style={{ background: '#111122', border: '1px solid #2a2a4a', color: '#ffffff' }} aria-label="City" />
                          <Input placeholder="ZIP" className="w-28 py-5 rounded-lg" style={{ background: '#111122', border: '1px solid #2a2a4a', color: '#ffffff' }} aria-label="ZIP code" />
                        </div>
                      </div>
                    </div>
                  )}

                  {checkoutStep === 2 && (
                    <div role="region" aria-label="Payment information">
                      <h3 className="text-lg font-bold mb-4" style={{ color: '#ffffff' }}>Payment Method</h3>
                      <p className="text-sm mb-4" style={{ color: '#a0a0b0' }}>
                        Enter your payment details or tell the assistant via voice.
                      </p>
                      <div className="space-y-3">
                        <Input placeholder="Card Number" className="py-5 rounded-lg" style={{ background: '#111122', border: '1px solid #2a2a4a', color: '#ffffff' }} aria-label="Card number" />
                        <div className="flex gap-3">
                          <Input placeholder="MM/YY" className="flex-1 py-5 rounded-lg" style={{ background: '#111122', border: '1px solid #2a2a4a', color: '#ffffff' }} aria-label="Expiry date" />
                          <Input placeholder="CVV" className="w-28 py-5 rounded-lg" style={{ background: '#111122', border: '1px solid #2a2a4a', color: '#ffffff' }} aria-label="CVV" />
                        </div>
                      </div>
                    </div>
                  )}

                  {checkoutStep === 3 && (
                    <div role="region" aria-label="Order confirmation" className="text-center py-6">
                      <div className="inline-flex items-center justify-center w-20 h-20 rounded-full mb-4" style={{ background: 'rgba(74,222,128,0.15)' }}>
                        <FaCheck size={36} color="#4ade80" />
                      </div>
                      <h3 className="text-xl font-bold mb-2" style={{ color: '#ffffff' }}>Confirm Your Order</h3>
                      <p className="text-sm mb-4" style={{ color: '#a0a0b0' }}>
                        Total: <span style={{ color: '#e94560' }} className="font-bold text-lg">{cart?.total ?? '$0.00'}</span>
                      </p>
                      <p className="text-sm" style={{ color: '#6a6a8a' }}>
                        Say "confirm order" or press the button below to complete your purchase.
                      </p>
                    </div>
                  )}

                  {/* Step Navigation */}
                  <div className="flex gap-3 mt-6">
                    {checkoutStep > 0 && (
                      <Button
                        onClick={() => {
                          setCheckoutStep((s) => s - 1)
                          speak(`Going back to step ${checkoutStep}.`)
                        }}
                        variant="outline"
                        className="flex-1 py-5 rounded-lg"
                        style={{ borderColor: '#3a3a5a', color: '#c0c0d0', background: 'transparent' }}
                        aria-label="Previous step"
                      >
                        <FaChevronLeft size={14} className="mr-2" />
                        Back
                      </Button>
                    )}
                    <Button
                      onClick={() => {
                        if (checkoutStep < 3) {
                          setCheckoutStep((s) => s + 1)
                          const steps = ['Review', 'Shipping', 'Payment', 'Confirmation']
                          speak(`Moving to ${steps[checkoutStep + 1]} step.`)
                        } else {
                          handleAgentCall('Confirm and place my order')
                          speak('Your order has been placed! Thank you for shopping with AccessShop.')
                          setCart({ items: [], total: '$0.00' })
                          setCheckoutStep(0)
                          setCurrentView('home')
                        }
                      }}
                      className="flex-1 py-5 rounded-lg font-semibold"
                      style={{ background: checkoutStep === 3 ? '#4ade80' : '#e94560', color: checkoutStep === 3 ? '#0a0a0a' : '#ffffff' }}
                      aria-label={checkoutStep === 3 ? 'Place order' : 'Continue to next step'}
                    >
                      {checkoutStep === 3 ? (
                        <>
                          <FaCheck size={14} className="mr-2" />
                          Place Order
                        </>
                      ) : (
                        <>
                          Continue
                          <FaChevronRight size={14} className="ml-2" />
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </section>
          )}
        </main>

        {/* ===== BOTTOM CONTROL BAR ===== */}
        <div
          className="fixed bottom-0 left-0 right-0 z-40"
          style={{ background: '#0d0d1a', borderTop: '1px solid #2a2a4a' }}
          role="toolbar"
          aria-label="Blink detection controls"
        >
          {/* Camera row */}
          <div className="px-4 py-2 flex items-center gap-3 overflow-x-auto" style={{ borderBottom: '1px solid #1a1a3a' }}>
            {/* Camera Preview */}
            <div className="shrink-0 relative rounded-lg overflow-hidden" style={{ width: '80px', height: '60px', background: '#111122', border: '1px solid #2a2a4a' }}>
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
                style={{ display: cameraStream ? 'block' : 'none' }}
                aria-hidden="true"
              />
              {!cameraStream && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <FaEye size={20} color="#3a3a5a" />
                </div>
              )}
              {isBlinkDetectionActive && (
                <div className="absolute top-1 right-1 w-2 h-2 rounded-full animate-pulse" style={{ background: '#4ade80' }} />
              )}
            </div>

            {/* Camera Toggle */}
            <Button
              onClick={isBlinkDetectionActive ? stopCamera : startCamera}
              variant="ghost"
              className="shrink-0 text-xs px-3 py-2 rounded-lg"
              style={{ background: isBlinkDetectionActive ? 'rgba(74,222,128,0.15)' : 'rgba(42,42,74,0.5)', color: isBlinkDetectionActive ? '#4ade80' : '#6a6a8a', border: `1px solid ${isBlinkDetectionActive ? 'rgba(74,222,128,0.3)' : '#2a2a4a'}` }}
              aria-label={isBlinkDetectionActive ? 'Stop camera' : 'Start camera'}
            >
              {isBlinkDetectionActive ? <FaEye size={14} className="mr-1" /> : <FaEyeSlash size={14} className="mr-1" />}
              {isBlinkDetectionActive ? 'ON' : 'OFF'}
            </Button>

            {/* Spacer */}
            <div className="flex-1" />

            {/* Mic button in control bar */}
            <Button
              onClick={handleSingleBlink}
              variant="ghost"
              className="shrink-0 p-2.5 rounded-lg"
              style={{
                background: isListening ? 'rgba(74,222,128,0.15)' : 'rgba(42,42,74,0.5)',
                color: isListening ? '#4ade80' : '#6a6a8a',
                border: `1px solid ${isListening ? 'rgba(74,222,128,0.3)' : '#2a2a4a'}`,
              }}
              aria-label={isListening ? 'Stop microphone' : 'Start microphone'}
            >
              {isListening ? <BiMicrophone size={18} className="animate-pulse" /> : <BiMicrophoneOff size={18} />}
            </Button>
          </div>

          {/* Blink Simulation Buttons */}
          <div className="px-3 py-2 flex items-center gap-2 overflow-x-auto">
            <Button
              onClick={handleSingleBlink}
              className="shrink-0 text-xs py-4 px-4 rounded-lg font-semibold"
              style={{ background: 'rgba(251,191,36,0.15)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.3)' }}
              aria-label="Simulate single blink - toggle microphone"
            >
              <FaEye size={12} className="mr-1.5" />
              Single Blink
            </Button>
            <Button
              onClick={handleDoubleBlink}
              className="shrink-0 text-xs py-4 px-4 rounded-lg font-semibold"
              style={{ background: 'rgba(74,222,128,0.15)', color: '#4ade80', border: '1px solid rgba(74,222,128,0.3)' }}
              aria-label="Simulate double blink - read product details"
            >
              <FaEye size={12} className="mr-1.5" />
              Double Blink
            </Button>
            <Button
              onClick={handleTripleBlink}
              className="shrink-0 text-xs py-4 px-4 rounded-lg font-semibold"
              style={{ background: 'rgba(96,165,250,0.15)', color: '#60a5fa', border: '1px solid rgba(96,165,250,0.3)' }}
              aria-label="Simulate triple blink - open cart"
            >
              <FaEye size={12} className="mr-1.5" />
              Triple Blink
            </Button>
            <Button
              onClick={handleEyesClosed}
              className="shrink-0 text-xs py-4 px-4 rounded-lg font-semibold"
              style={{ background: 'rgba(233,69,96,0.15)', color: '#e94560', border: '1px solid rgba(233,69,96,0.3)' }}
              aria-label="Simulate eyes closed - navigate back"
            >
              <FaEyeSlash size={12} className="mr-1.5" />
              Eyes Closed
            </Button>
          </div>
        </div>

        {/* ===== AGENT STATUS SECTION ===== */}
        <div
          className="fixed bottom-0 left-0 right-0 z-30 px-4 py-1"
          style={{ background: '#080810', transform: 'translateY(100%)' }}
          aria-hidden="true"
        >
          {/* Hidden for layout purposes - agent status shown inline */}
        </div>

        {/* Agent Info - small footer area above the control bar when needed */}
        {activeAgentId && (
          <div
            className="fixed z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 p-6 rounded-2xl flex flex-col items-center gap-3"
            style={{ background: 'rgba(13,13,26,0.95)', border: '2px solid #2a2a4a', backdropFilter: 'blur(20px)' }}
            role="status"
            aria-live="assertive"
            aria-label="Processing request"
          >
            <div className="w-12 h-12 rounded-full border-3 border-t-transparent animate-spin" style={{ borderColor: '#e94560', borderTopColor: 'transparent', borderWidth: '3px' }} />
            <span className="text-sm font-semibold" style={{ color: '#ffffff' }}>Shopping Assistant</span>
            <span className="text-xs" style={{ color: '#6a6a8a' }}>Processing your request...</span>
          </div>
        )}

        {/* Small agent info badge */}
        <div
          className="fixed z-30 left-4 bottom-28 sm:bottom-24"
          style={{ opacity: 0.7 }}
          aria-label="Agent information"
        >
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs" style={{ background: '#111122', border: '1px solid #1a1a3a' }}>
            <div className="w-1.5 h-1.5 rounded-full" style={{ background: activeAgentId ? '#4ade80' : '#2a2a4a' }} />
            <span style={{ color: '#6a6a8a' }}>Shopping Assistant</span>
            <span style={{ color: '#3a3a5a' }}>|</span>
            <span style={{ color: '#4a4a6a' }}>Agent</span>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}
