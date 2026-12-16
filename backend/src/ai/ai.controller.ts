import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { AiService } from './ai.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('api/ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @UseGuards(JwtAuthGuard)
  @Get('config')
  getAiConfig() {
    return this.aiService.getAiRuntimeStatus();
  }

  @UseGuards(JwtAuthGuard)
  @Post('extract-deal')
  @HttpCode(HttpStatus.OK)
  async extractDeal(@Req() req: any, @Body() body: { rawBrief: string }) {
    return this.aiService.extractDealFromBrief(body?.rawBrief, req.user.sub);
  }
}
