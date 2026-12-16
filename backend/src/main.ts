import 'reflect-metadata';
import * as dotenv from 'dotenv';
dotenv.config();

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    cors: {
      origin: true,
      credentials: true,
    },
  });

  const port = parseInt(process.env.PORT || '4000', 10);
  await app.listen(port);
  console.log(`[PactVault] Backend server listening at http://localhost:${port}`);
}

bootstrap();
