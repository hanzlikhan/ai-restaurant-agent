import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  UploadedFile,
  UseInterceptors,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsOptional, IsString, IsIn } from 'class-validator';
import { AgentOrchestratorService } from './agent-orchestrator.service';
import { SessionManagerService } from './session-manager.service';
import { AiService } from '../ai/ai.service';

export class StartSessionDto {
  @IsOptional()
  @IsString()
  @IsIn(['en', 'ur', 'mixed'])
  language?: 'en' | 'ur' | 'mixed';
}

export class TextTurnDto {
  @IsString()
  message: string;

  @IsOptional()
  @IsString()
  @IsIn(['en', 'ur', 'mixed'])
  language?: 'en' | 'ur' | 'mixed';
}

@ApiTags('Voice')
@Controller('voice')
export class VoiceController {
  private readonly logger = new Logger(VoiceController.name);

  constructor(
    private readonly agentOrchestrator: AgentOrchestratorService,
    private readonly sessionManager: SessionManagerService,
    private readonly aiService: AiService,
  ) {}

  @Get('status')
  @ApiOperation({ summary: 'Get AI providers availability and engine status' })
  async getStatus() {
    return this.aiService.getProviderStatus();
  }

  @Post('session/start')
  @ApiOperation({ summary: 'Start a new AI voice/text interaction session' })
  startSession(@Body() dto?: StartSessionDto) {
    const session = this.sessionManager.createSession(dto?.language || 'mixed');
    return {
      sessionId: session.sessionId,
      agentState: session.agentState,
      language: session.language,
      greetingText:
        session.language === 'ur'
          ? 'السلام علیکم! دیسی ڈھابہ میں خوش آمدید۔ میں آپ کا AI وائس ایجنٹ ہوں۔ آپ کیا آرڈر کرنا چاہیں گے؟'
          : 'Welcome to Desi Dhaba! I am your AI Voice Agent. What would you like to order today?',
    };
  }

  @Post('session/:id/text')
  @ApiOperation({ summary: 'Send a text message turn to the AI agent' })
  async textTurn(@Param('id') id: string, @Body() dto: TextTurnDto) {
    return this.agentOrchestrator.processTextTurn(
      id,
      dto.message,
      dto.language,
    );
  }

  @Post('session/:id/audio')
  @UseInterceptors(FileInterceptor('audio'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        audio: { type: 'string', format: 'binary' },
        language: { type: 'string', example: 'ur' },
      },
    },
  })
  @ApiOperation({
    summary:
      'Upload audio recording (WebM/WAV) to STT and process AI agent turn',
  })
  async audioTurn(
    @Param('id') id: string,
    @UploadedFile() file?: { buffer: Buffer; mimetype?: string },
    @Query('language') language?: 'en' | 'ur' | 'mixed',
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('Audio file payload missing');
    }

    return this.agentOrchestrator.processAudioTurn(id, file.buffer, language);
  }

  @Get('session/:id')
  @ApiOperation({
    summary: 'Get current session state, cart items, and customer info',
  })
  getSession(@Param('id') id: string) {
    return this.sessionManager.getSession(id);
  }

  @Post('session/:id/end')
  @ApiOperation({ summary: 'End and clean up a voice session' })
  endSession(@Param('id') id: string) {
    const deleted = this.sessionManager.deleteSession(id);
    return { sessionId: id, success: deleted };
  }
}
