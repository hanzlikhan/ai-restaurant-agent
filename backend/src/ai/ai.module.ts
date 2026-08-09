import { Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { AiBusinessService } from './ai-business.service';
import { STT_PROVIDER } from './interfaces/stt-provider.interface';
import { LLM_PROVIDER } from './interfaces/conversational-ai-provider.interface';
import { TTS_PROVIDER } from './interfaces/tts-provider.interface';
import { GroqSTTProvider } from './providers/groq-stt.provider';
import { GroqLLMProvider } from './providers/groq-llm.provider';
import { GeminiLLMProvider } from './providers/gemini-llm.provider';
import { HybridLLMProvider } from './providers/hybrid-llm.provider';
import { BrowserTTSProvider } from './providers/browser-tts.provider';

import { MenuItemsModule } from '../menu-items/menu-items.module';
import { OrdersModule } from '../orders/orders.module';
import { CustomersModule } from '../customers/customers.module';

/**
 * AI Module
 *
 * Provides multi-provider abstractions (Groq Llama 3 + Google Gemini 2.0)
 * with automatic failover and load balancing.
 */
@Module({
  imports: [MenuItemsModule, OrdersModule, CustomersModule],
  providers: [
    AiService,
    AiBusinessService,
    GroqLLMProvider,
    GeminiLLMProvider,
    { provide: STT_PROVIDER, useClass: GroqSTTProvider },
    { provide: LLM_PROVIDER, useClass: HybridLLMProvider },
    { provide: TTS_PROVIDER, useClass: BrowserTTSProvider },
  ],
  exports: [AiService, AiBusinessService],
})
export class AiModule {}
