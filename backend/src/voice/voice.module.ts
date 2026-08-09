import { Module } from '@nestjs/common';
import { VoiceController } from './voice.controller';
import { AgentOrchestratorService } from './agent-orchestrator.service';
import { SessionManagerService } from './session-manager.service';
import { AiModule } from '../ai/ai.module';

@Module({
  imports: [AiModule],
  controllers: [VoiceController],
  providers: [AgentOrchestratorService, SessionManagerService],
  exports: [AgentOrchestratorService, SessionManagerService],
})
export class VoiceModule {}
