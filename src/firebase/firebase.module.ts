import { Global, Module } from '@nestjs/common';
import * as admin from 'firebase-admin';
import { ConfigService } from '@nestjs/config';

@Global()
@Module({
  providers: [
    {
      provide: 'FIREBASE_ADMIN',
      useFactory: (configService: ConfigService) => {
        if (!admin.apps.length) {
          const base64Credentials = configService.get<string>(
            'FIREBASE_CREDENTIALS_BASE64',
          );

          if (!base64Credentials) {
            throw new Error('FIREBASE_CREDENTIALS_BASE64 is required');
          }

          const credentialsJson = Buffer.from(
            base64Credentials,
            'base64',
          ).toString('utf-8');

          const serviceAccount = JSON.parse(credentialsJson);

          return admin.initializeApp({
            credential: admin.credential.cert(serviceAccount),
          });
        }

        return admin.app();
      },
      inject: [ConfigService],
    },
  ],
  exports: ['FIREBASE_ADMIN'],
})
export class FirebaseModule {}
