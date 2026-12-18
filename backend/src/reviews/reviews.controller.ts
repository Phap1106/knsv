import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Headers,
  Req,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DealReviewsService } from './deal-reviews.service';
import { ReviewArbitrationService } from './review-arbitration.service';

@Controller('api')
export class ReviewsController {
  constructor(
    private readonly reviewsService: DealReviewsService,
    private readonly arbitrationService: ReviewArbitrationService,
  ) {}

  @Get('public/rooms/:roomCode/reviews')
  getPublicRoomReviews(@Param('roomCode') roomCode: string) {
    return this.reviewsService.getPublicRoomReviewsBundle(roomCode);
  }

  @Post('public/rooms/:roomCode/reviews')
  @UseInterceptors(
    FilesInterceptor('images', 3, {
      limits: { fileSize: 8 * 1024 * 1024 },
    }),
  )
  submitClientReview(
    @Param('roomCode') roomCode: string,
    @Headers('x-room-token') roomToken: string | undefined,
    @Body()
    body: {
      starRating: number;
      quickTags?: string[] | string;
      commentText?: string;
    },
    @UploadedFiles() images?: Express.Multer.File[],
  ) {
    return this.reviewsService.submitClientDealReview(
      roomCode,
      roomToken,
      body,
      images || [],
    );
  }

  @Get('public/review-media/:fileName')
  serveReviewImage(
    @Param('fileName') fileName: string,
    @Res() res: Response,
  ) {
    const fullPath = this.reviewsService.getReviewMediaFilePath(fileName);
    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.sendFile(fullPath);
  }

  @UseGuards(JwtAuthGuard)
  @Get('deals/:dealId/review-appeal')
  getOwnerDealReviewAppeal(@Req() req: any, @Param('dealId') dealId: string) {
    return this.arbitrationService.getOwnerDealReviewAndAppeal(
      req.user.sub,
      dealId,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('reviews/:reviewId/reply')
  @HttpCode(HttpStatus.OK)
  replyToReview(
    @Req() req: any,
    @Param('reviewId') reviewId: string,
    @Body() body: { replyText: string },
  ) {
    return this.reviewsService.postOwnerReplyToReview(
      req.user.sub,
      reviewId,
      body?.replyText,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('reviews/:reviewId/appeal/chat')
  @HttpCode(HttpStatus.OK)
  chatWithReviewArbitrator(
    @Req() req: any,
    @Param('reviewId') reviewId: string,
    @Body() body: { message: string; finalizeVerdict?: boolean },
  ) {
    return this.arbitrationService.startOrContinueAppealChat(
      req.user.sub,
      reviewId,
      body,
    );
  }
}
