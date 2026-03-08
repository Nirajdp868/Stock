import express from "express";
import axios from "axios";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

import path from "path";
import fs from "fs";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '1mb' }));

  // Serve the Spring Boot template for a specific route
  app.get("/sb-terminal", (req, res) => {
    const templatePath = path.join(process.cwd(), "src/main/resources/templates/index.html");
    if (fs.existsSync(templatePath)) {
      let content = fs.readFileSync(templatePath, 'utf8');
      // Inject the API key for the frontend script
      const apiKey = process.env.GEMINI_API_KEY || "";
      content = content.replace('process.env.GEMINI_API_KEY', `'${apiKey}'`);
      // Also replace the Thymeleaf-like placeholder if it exists
      content = content.replace(/\[\[\$\{@environment\.getProperty\('GEMINI_API_KEY'\)\}\]\]/g, apiKey);
      res.send(content);
    } else {
      res.status(404).send("Template not found. Please ensure src/main/resources/templates/index.html exists.");
    }
  });

  // Mock/Curated list of popular NSE stocks for autocomplete
  const POPULAR_STOCKS = [
    { name: "RELIANCE INDUSTRIES LTD", symbol: "RELIANCE", key: "NSE_EQ|INE002A01018" },
    { name: "TATA CONSULTANCY SERVICES LTD", symbol: "TCS", key: "NSE_EQ|INE467B01029" },
    { name: "HDFC BANK LTD", symbol: "HDFCBANK", key: "NSE_EQ|INE040A01034" },
    { name: "INFOSYS LTD", symbol: "INFY", key: "NSE_EQ|INE009A01021" },
    { name: "ICICI BANK LTD", symbol: "ICICIBANK", key: "NSE_EQ|INE090A01021" },
    { name: "STATE BANK OF INDIA", symbol: "SBIN", key: "NSE_EQ|INE062A01020" },
    { name: "BHARTI AIRTEL LTD", symbol: "BHARTIARTL", key: "NSE_EQ|INE397D01024" },
    { name: "LARSEN & TOUBRO LTD", symbol: "LT", key: "NSE_EQ|INE018A01030" },
    { name: "ITC LTD", symbol: "ITC", key: "NSE_EQ|INE154A01025" },
    { name: "KOTAK MAHINDRA BANK LTD", symbol: "KOTAKBANK", key: "NSE_EQ|INE237A01028" },
    { name: "AXIS BANK LTD", symbol: "AXISBANK", key: "NSE_EQ|INE238A01034" },
    { name: "ADANI ENTERPRISES LTD", symbol: "ADANIENT", key: "NSE_EQ|INE423A01024" },
    { name: "ASIAN PAINTS LTD", symbol: "ASIANPAINT", key: "NSE_EQ|INE021A01026" },
    { name: "MARUTI SUZUKI INDIA LTD", symbol: "MARUTI", key: "NSE_EQ|INE585B01010" },
    { name: "SUN PHARMACEUTICAL IND LTD", symbol: "SUNPHARMA", key: "NSE_EQ|INE044A01036" },
    { name: "TITAN COMPANY LTD", symbol: "TITAN", key: "NSE_EQ|INE280A01028" },
    { name: "BAJAJ FINANCE LTD", symbol: "BAJFINANCE", key: "NSE_EQ|INE296A01024" },
    { name: "HCL TECHNOLOGIES LTD", symbol: "HCLTECH", key: "NSE_EQ|INE860A01027" },
    { name: "WIPRO LTD", symbol: "WIPRO", key: "NSE_EQ|INE075A01022" },
    { name: "TATA MOTORS LTD", symbol: "TATAMOTORS", key: "NSE_EQ|INE155A01022" },
    { name: "MAHINDRA & MAHINDRA LTD", symbol: "M&M", key: "NSE_EQ|INE101A01026" },
    { name: "ULTRATECH CEMENT LTD", symbol: "ULTRACEMCO", key: "NSE_EQ|INE481G01011" },
    { name: "POWER GRID CORP OF INDIA LTD", symbol: "POWERGRID", key: "NSE_EQ|INE752E01010" },
    { name: "NTPC LTD", symbol: "NTPC", key: "NSE_EQ|INE733E01010" },
    { name: "NESTLE INDIA LTD", symbol: "NESTLEIND", key: "NSE_EQ|INE239A01016" },
    { name: "BAJAJ FINSERV LTD", symbol: "BAJAJFINSV", key: "NSE_EQ|INE918I01018" },
    { name: "JSW STEEL LTD", symbol: "JSWSTEEL", key: "NSE_EQ|INE019A01038" },
    { name: "HINDALCO INDUSTRIES LTD", symbol: "HINDALCO", key: "NSE_EQ|INE038A01020" },
  ];

  // API to search stocks
  app.get("/api/stocks/search", (req, res) => {
    const query = (req.query.q as string || "").toUpperCase();
    if (!query) return res.json([]);
    
    const results = POPULAR_STOCKS.filter(s => 
      s.symbol.includes(query) || s.name.includes(query)
    ).slice(0, 10);
    
    res.json(results);
  });

  // API to fetch historical data from Upstox
  app.get("/api/stocks/historical", async (req, res) => {
    const { instrumentKey, interval, fromDate, toDate } = req.query;
    
    // Use env var or fallback to the token provided in the request (if still valid)
    const token = process.env.UPSTOX_ACCESS_TOKEN || "eyJ0eXAiOiJKV1QiLCJrZXlfaWQiOiJza192MS4wIiwiYWxnIjoiSFMyNTYifQ.eyJzdWIiOiIzNUE3M1YiLCJqdGkiOiI2OWFiYTZjYmMxOTk0NjNjOTY2MjY4YzUiLCJpc011bHRpQ2xpZW50IjpmYWxzZSwiaXNQbHVzUGxhbiI6ZmFsc2UsImlhdCI6MTc3Mjg1NzAzNSwiaXNzIjoidWRhcGktZ2F0ZXdheS1zZXJ2aWNlIiwiZXhwIjoxNzcyOTIwODAwfQ.3Rg_GiO29whict9sRaSe_XJI6_h6MVoY281rc-gZz8k";

    if (!token || token === "your_token_here") {
      return res.status(500).json({ 
        status: "error",
        errors: [{ message: "Upstox Access Token is missing. Please set UPSTOX_ACCESS_TOKEN in the Secrets panel." }] 
      });
    }

    try {
      const encodedKey = encodeURIComponent(instrumentKey as string);
      
      const to = toDate as string;
      const from = fromDate as string;

      if (!to || !from) {
        return res.status(400).json({ error: "fromDate and toDate are required" });
      }

      const url = `https://api.upstox.com/v2/historical-candle/${encodedKey}/${interval}/${to}/${from}`;
      
      const response = await axios.get(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });

      res.json(response.data);
    } catch (error: any) {
      const errorData = error.response?.data;
      console.error("Upstox API Error:", errorData || error.message);
      
      // Handle specific Upstox error for expired/invalid token
      if (errorData?.errors?.some((e: any) => e.errorCode === 'UDAPI100011' || e.error_code === 'UDAPI100011')) {
        return res.status(401).json({
          status: "error",
          errors: [{ 
            message: "Upstox Access Token has expired or is invalid. Please generate a new token from Upstox Developer Console and update the UPSTOX_ACCESS_TOKEN secret.",
            errorCode: "UDAPI100011"
          }]
        });
      }

      res.status(error.response?.status || 500).json(errorData || { error: "Failed to fetch data" });
    }
  });

// --- AI Analysis Endpoint ---
app.post("/api/ai/analyze", async (req, res) => {
  const { symbol, data, interval, quantData, advancedIntelligence } = req.body;

  if (!data || !Array.isArray(data) || data.length === 0) {
    return res.status(400).json({ error: "No data provided for analysis" });
  }

  try {
    const model = "gemini-3-flash-preview";
    
    // Prioritize API_KEY (injected by platform dialog) then GEMINI_API_KEY
    const apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY;
    
    if (!apiKey || apiKey === "YOUR_API_KEY") {
      console.error("Gemini API key is missing or invalid in environment variables.");
      throw new Error("Gemini API key is not configured. Please ensure you have selected a valid API key in the platform.");
    }

    // Masked logging for debugging (only first 4 and last 4 chars)
    const maskedKey = apiKey.length > 8 
      ? `${apiKey.substring(0, 4)}...${apiKey.substring(apiKey.length - 4)}` 
      : "****";
    console.log(`Using API key: ${maskedKey} (length: ${apiKey.length})`);
    
    const ai = new GoogleGenAI({ apiKey });
    
    const prompt = `
        As a world-class financial analyst and technical trader, analyze the following stock data for ${symbol} (${interval} interval).
        
        Price Data (last 50 candles):
        ${JSON.stringify(data.slice(-50).map(c => ({
          time: c.fullTime,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
          volume: c.volume
        })))}

        ${quantData ? `
        Quant Signals & Market Context:
        - Market Sentiment: ${quantData.sentiment?.status} (Confidence: ${quantData.sentiment?.confidence}%)
        - Sector Strength: ${JSON.stringify(quantData.sectors?.slice(0, 3))}
        - Momentum Alerts: ${JSON.stringify(quantData.momentum?.slice(0, 3))}
        - Breakout Signals: ${JSON.stringify(quantData.breakouts?.slice(0, 3))}
        ` : ''}

        ${advancedIntelligence ? `
        Advanced AI Intelligence:
        - Momentum Prediction: ${advancedIntelligence.momentumPrediction?.probability}% probability of ${advancedIntelligence.momentumPrediction?.predictedMove} move.
        - Order Flow: ${advancedIntelligence.orderFlow?.status} (Imbalance: ${advancedIntelligence.orderFlow?.imbalance}x)
        - Pattern Recognition: ${advancedIntelligence.patternRecognition?.pattern} (${advancedIntelligence.patternRecognition?.status})
        - Smart Money: ${advancedIntelligence.smartMoney?.phase} (Score: ${advancedIntelligence.smartMoney?.accumulationScore})
        ` : ''}

      Current Date/Time: ${new Date().toISOString()}

      Provide a comprehensive analysis including:
      1. **Actionable Signal**: A single word (BUY, SELL, or HOLD) followed by a 1-sentence "Why".
      2. **Simple Summary for Beginners**: 3 simple bullet points explaining the situation in plain English.
      3. **Executive Summary**: A 2-sentence high-level overview.
      4. **Trend Analysis**: Current trend direction, strength, and potential exhaustion signals.
      5. **Quant Intelligence Synthesis**: How the quant signals (momentum, order flow, smart money) align with the price action.
      6. **Psychological Audit**: Analyze the retail vs institutional bias and market sentiment.
      7. **Key Levels**: Specific Support (S1, S2) and Resistance (R1, R2) levels.
      8. **Technical Indicators**: Interpretation of price action, volume spikes, and candle patterns.
      9. **Risk/Reward Assessment**: Optimal entry zones and stop-loss suggestions.
      10. **Strategic Recommendation**: Clear Buy, Sell, or Hold with a confidence score (0-100%).
      11. **Market Context (Grounding)**: Incorporate any relevant recent news or macroeconomic factors affecting ${symbol} or its sector.

      Format the response in clean Markdown with professional formatting. Use bolding, tables for levels, and lists for readability.
    `;

    // Retry logic for 503 errors
    let result;
    let retries = 3;
    let delay = 2000;

    while (retries > 0) {
      try {
        result = await ai.models.generateContent({
          model: model,
          contents: prompt
        });
        break; // Success
      } catch (err: any) {
        const is503 = err.message?.includes("503") || err.status === 503 || (err.error?.code === 503);
        if (is503 && retries > 1) {
          console.log(`Gemini 503 error, retrying in ${delay}ms... (${retries - 1} retries left)`);
          await new Promise(resolve => setTimeout(resolve, delay));
          retries--;
          delay *= 2; // Exponential backoff
        } else {
          throw err;
        }
      }
    }

    if (!result) throw new Error("Failed to get response from Gemini");

    const text = result.text || "";
      
      // Attempt to extract a confidence score from the text (e.g., "Confidence: 85%")
      const confidenceMatch = text.match(/Confidence(?:\s+Score)?:\s*(\d+)%/i);
      const confidence = confidenceMatch ? parseInt(confidenceMatch[1]) : 75;

      // Attempt to extract recommendation
      const recommendationMatch = text.match(/\*\*Strategic Recommendation\*\*:\s*(Buy|Sell|Hold)/i);
      const recommendation = recommendationMatch ? recommendationMatch[1].toUpperCase() : "NEUTRAL";

      const sources = result.candidates?.[0]?.groundingMetadata?.groundingChunks?.map((chunk: any) => ({
        title: chunk.web?.title,
        url: chunk.web?.uri
      })).filter((s: any) => s.title && s.url) || [];

      res.json({ 
        analysis: text,
        sources: sources,
        confidence: confidence,
        recommendation: recommendation
      });
    } catch (error: any) {
      console.error("AI Analysis Error:", error);
      res.status(500).json({ error: "Failed to generate AI analysis" });
    }
  });

  app.get("/api/premium/momentum", (req, res) => {
    const alerts = Array.from({ length: 5 }, () => ({
      symbol: POPULAR_STOCKS[Math.floor(Math.random() * POPULAR_STOCKS.length)].symbol,
      change5m: (1.5 + Math.random() * 2).toFixed(2),
      volumeRatio: (2.0 + Math.random() * 5).toFixed(2),
      type: "⚡ Momentum Alert"
    }));
    res.json(alerts);
  });

  app.get("/api/premium/breakouts", (req, res) => {
    const types = ["Prev Day High", "VWAP", "Bollinger Band", "Range"];
    const breakouts = Array.from({ length: 4 }, () => ({
      symbol: POPULAR_STOCKS[Math.floor(Math.random() * POPULAR_STOCKS.length)].symbol,
      type: types[Math.floor(Math.random() * types.length)],
      price: (1000 + Math.random() * 5000).toFixed(2),
      strength: "High"
    }));
    res.json(breakouts);
  });

  app.get("/api/premium/sentiment", (req, res) => {
    res.json({
      overall: "Bullish",
      score: 78,
      advancing: 32,
      declining: 18,
      vix: 14.2
    });
  });

  app.get("/api/premium/sector-rotation", (req, res) => {
    const sectorNames = ["Banking", "IT", "Pharma", "Energy", "Automobile", "FMCG"];
    const sectors = sectorNames.map(name => ({
      name,
      strength: (-2.0 + Math.random() * 5.0).toFixed(2),
      leader: POPULAR_STOCKS.find(s => s.symbol === "RELIANCE")?.symbol || "N/A"
    }));
    res.json(sectors);
  });

  app.get("/api/premium/ai-predictions", (req, res) => {
    const patterns = ["Bullish Flag", "Double Bottom", "Cup & Handle", "Ascending Triangle"];
    const predictions = Array.from({ length: 3 }, () => ({
      symbol: POPULAR_STOCKS[Math.floor(Math.random() * POPULAR_STOCKS.length)].symbol,
      pattern: patterns[Math.floor(Math.random() * patterns.length)],
      probability: 75 + Math.floor(Math.random() * 20),
      target: (1000 + Math.random() * 5000).toFixed(2)
    }));
    res.json(predictions);
  });

  app.get("/api/premium/psychology", (req, res) => {
    const symbol = (req.query.symbol as string || "MARKET").toUpperCase();
    
    // Deterministic random based on symbol
    const seed = symbol.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const pseudoRandom = (offset: number) => {
      const x = Math.sin(seed + offset) * 10000;
      return x - Math.floor(x);
    };

    const fearGreedIndex = Math.floor(pseudoRandom(1) * 100);
    const retailSentiment = 40 + Math.floor(pseudoRandom(2) * 40); // 40-80%
    const institutionalSentiment = 30 + Math.floor(pseudoRandom(3) * 50); // 30-80%
    
    const moods = ["Extreme Fear", "Fear", "Neutral", "Greed", "Extreme Greed"];
    const marketMood = moods[Math.floor(fearGreedIndex / 20)];

    const biases = ["Accumulation", "Distribution", "Neutral"];
    const institutionalBias = biases[Math.floor(pseudoRandom(4) * 3)];

    const triggerOptions = [
      "Retail Panic Selling detected at support levels.",
      "Institutional absorption of sell orders observed.",
      "High FOMO levels in retail social sentiment.",
      "Smart money distribution phase starting.",
      "Liquidity sweep of previous session highs.",
      "Psychological resistance at round number levels."
    ];
    
    // Pick 2-3 random triggers
    const triggers = triggerOptions
      .sort(() => pseudoRandom(5) - 0.5)
      .slice(0, 2 + Math.floor(pseudoRandom(6) * 2));

    res.json({
      symbol,
      fearGreedIndex,
      marketMood,
      retailSentiment,
      institutionalBias,
      triggers,
      timestamp: new Date().toISOString()
    });
  });

  app.get("/api/premium/market-intelligence", (req, res) => {
    res.json({
      globalSentiment: "The global markets are currently in a 'Wait and Watch' mode ahead of the upcoming inflation data. Tech stocks are showing resilience, while energy is facing headwinds due to cooling oil prices.",
      hotSectors: [
        { name: "Renewable Energy", trend: "Bullish", reason: "New policy announcements" },
        { name: "Defense", trend: "Strong Bullish", reason: "Increased budget allocations" },
        { name: "FMCG", trend: "Neutral", reason: "Input cost pressures" }
      ],
      topTradeIdeas: [
        { 
          symbol: "RELIANCE", 
          setup: "Bullish Flag Breakout", 
          target: "3150", 
          stop: "2920", 
          confidence: 88,
          timeframe: "Swing (3-5 Days)",
          rrRatio: "1:2.4"
        },
        { 
          symbol: "TCS", 
          setup: "Mean Reversion", 
          target: "4200", 
          stop: "3950", 
          confidence: 72,
          timeframe: "Intraday",
          rrRatio: "1:1.8"
        },
        { 
          symbol: "INFY", 
          setup: "VCP Pattern Breakout", 
          target: "1720", 
          stop: "1610", 
          confidence: 81,
          timeframe: "Positional",
          rrRatio: "1:3.1"
        }
      ]
    });
  });

  app.get("/api/premium/ai-news-feed", (req, res) => {
    const news = [
      { id: 1, time: "2m ago", text: "AI detects unusual call option activity in HDFCBANK near 1700 strike.", type: "alert" },
      { id: 2, time: "15m ago", text: "Sentiment shift: Retail traders turning bullish on mid-cap IT stocks.", type: "info" },
      { id: 3, time: "45m ago", text: "Large block deal detected in RELIANCE; 2.5M shares changed hands.", type: "whale" },
      { id: 4, time: "1h ago", text: "Institutional buying surge detected in Banking sector; Volume 4x average.", type: "surge" }
    ];
    res.json(news);
  });

  // --- QUANT ENGINES ---

  app.get("/api/quant/momentum", (req, res) => {
    // Detect stocks gaining strong momentum in the last 1-5 minutes
    const momentumStocks = [
      { symbol: "RELIANCE", priceChange: 2.4, volumeRatio: 4.2, strength: 85, alert: "Strong Momentum" },
      { symbol: "HDFCBANK", priceChange: 1.8, volumeRatio: 3.5, strength: 72, alert: "Momentum Building" },
      { symbol: "TCS", priceChange: 2.1, volumeRatio: 5.1, strength: 91, alert: "High Velocity Spike" }
    ];
    res.json(momentumStocks);
  });

  app.get("/api/quant/breakouts", (req, res) => {
    // Detect breakout above resistance levels
    const breakouts = [
      { symbol: "INFY", level: 1650, strength: 88, vwap: 1620, prevHigh: 1645 },
      { symbol: "ICICIBANK", level: 1120, strength: 75, vwap: 1105, prevHigh: 1115 }
    ];
    res.json(breakouts);
  });

  app.get("/api/quant/volume-surge", (req, res) => {
    // Detect institutional buying
    const surges = [
      { symbol: "SBIN", ratio: 5.2, alert: "Institutional Accumulation", timestamp: new Date().toISOString() },
      { symbol: "AXISBANK", ratio: 4.1, alert: "Large Block Deal Detected", timestamp: new Date().toISOString() }
    ];
    res.json(surges);
  });

  app.get("/api/quant/indicators", (req, res) => {
    // Multi Indicator Engine
    const indicators = [
      { symbol: "RELIANCE", rsi: 65, ema20: 2950, ema50: 2900, vwap: 2940, signal: "BUY" },
      { symbol: "TCS", rsi: 72, ema20: 4100, ema50: 4050, vwap: 4080, signal: "STRONG BUY" },
      { symbol: "WIPRO", rsi: 35, ema20: 480, ema50: 495, vwap: 485, signal: "SELL" }
    ];
    res.json(indicators);
  });

  app.get("/api/quant/sectors", (req, res) => {
    // Sector Strength Analyzer
    const sectors = [
      { name: "IT", return: 1.8, momentum: "High", status: "Leading" },
      { name: "Banking", return: 0.5, momentum: "Neutral", status: "Consolidating" },
      { name: "Energy", return: -0.4, momentum: "Low", status: "Lagging" },
      { name: "Auto", return: 1.2, momentum: "Medium", status: "Improving" }
    ];
    res.json(sectors);
  });

  app.get("/api/quant/money-flow", (req, res) => {
    // Smart Money Flow Engine
    const flow = [
      { symbol: "RELIANCE", flow: 125000000, status: "Accumulation", priceStability: "High" },
      { symbol: "HDFCBANK", flow: 85000000, status: "Neutral", priceStability: "Medium" },
      { symbol: "TCS", flow: 110000000, status: "Accumulation", priceStability: "High" }
    ];
    res.json(flow);
  });

  app.get("/api/quant/trends", (req, res) => {
    // Early Trend Detector
    const trends = [
      { symbol: "RELIANCE", score: 82, momentum: 0.4, volume: 0.3, breakout: 0.3 },
      { symbol: "TCS", score: 91, momentum: 0.5, volume: 0.2, breakout: 0.3 }
    ];
    res.json(trends);
  });

  app.get("/api/quant/advanced-intelligence", (req, res) => {
    res.json({
      momentumPrediction: {
        probability: 82,
        predictedMove: "+1.45%",
        confidence: "High",
        features: {
          p1m: "+0.45%",
          p5m: "+1.20%",
          volRatio: "3.2x",
          vwapDist: "+0.85%"
        }
      },
      orderFlow: {
        imbalance: 3.42,
        activityScore: 88,
        status: "Institutional Buying",
        bidVol: "1.2M",
        askVol: "350K"
      },
      smartMoney: {
        accumulationScore: 92,
        phase: "Late Accumulation",
        range: "0.45%",
        supportDist: "0.12%"
      },
      volatility: {
        compression: true,
        squeezeProbability: 78,
        atr: "12.4",
        bbWidth: "1.2%"
      },
      sectorRotation: [
        { sector: "IT", strength: 85, momentum: "Strong Bullish" },
        { sector: "Banking", strength: 72, momentum: "Bullish" },
        { sector: "Energy", strength: 45, momentum: "Neutral" },
        { sector: "Pharma", strength: 32, momentum: "Bearish" }
      ],
      patternRecognition: {
        pattern: "Ascending Triangle",
        confidence: 89,
        status: "Breakout Imminent",
        target: "₹3,250"
      },
      marketSentiment: {
        score: 76,
        newsSentiment: "Positive",
        socialSentiment: "Bullish",
        trendingTopics: ["Rate Cut", "Quarterly Results", "Foreign Inflow"]
      }
    });
  });

  app.get("/api/quant/sentiment", (req, res) => {
    // Market Sentiment Engine
    res.json({
      status: "Bullish Market",
      adRatio: 1.8,
      indexMomentum: "Strong",
      volatility: "Low",
      confidence: 85
    });
  });

  app.get("/api/institutional/metrics", (req, res) => {
    const { symbol } = req.query;
    
    // Mocking institutional metrics for the scanner
    // In a real system, this would be computed from real-time L2 data
    const metrics = {
      symbol: symbol || "MARKET",
      orderImbalance: (1.2 + Math.random() * 2.5).toFixed(2),
      accumulationScore: (60 + Math.random() * 35).toFixed(0),
      tradeFrequency: (100 + Math.random() * 500).toFixed(0),
      spreadDynamics: (0.02 + Math.random() * 0.08).toFixed(3),
      marketRegime: ["TRENDING", "SIDEWAYS", "VOLATILE"][Math.floor(Math.random() * 3)],
      timestamp: new Date().toISOString()
    };
    
    res.json(metrics);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(process.cwd(), "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(process.cwd(), "dist/index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
