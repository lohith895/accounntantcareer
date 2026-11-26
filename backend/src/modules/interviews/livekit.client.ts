import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as path from 'path';
import {
  AccessToken,
  EgressClient,
  EncodedFileOutput,
  EncodedFileType,
  WebhookReceiver,
} from 'livekit-server-sdk';

export const LIVEKIT_CLIENT = Symbol('LIVEKIT_CLIENT');

export interface LiveKitWebhookEvent {
  event?: string;
  egressInfo?: {
    egressId?: string;
    roomName?: string;
    fileResults?: Array<{
      filename?: string;
      size?: number;
      location?: string;
    }>;
  };
}

export interface LiveKitClient {
  createParticipantToken(
    roomName: string,
    participantIdentity: string,
    participantName: string,
  ): Promise<string>;
  startRoomCompositeEgress(
    roomName: string,
    objectKey: string,
  ): Promise<{ egressId: string }>;
  verifyWebhook(
    rawBody: string,
    authHeader: string,
  ): Promise<LiveKitWebhookEvent>;
}

@Injectable()
export class SdkLiveKitClient implements LiveKitClient {
  private readonly apiKey: string;
  private readonly apiSecret: string;
  private readonly livekitUrl: string;
  private readonly webhookReceiver: WebhookReceiver;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.getOrThrow<string>('LIVEKIT_API_KEY');
    this.apiSecret = this.configService.getOrThrow<string>('LIVEKIT_API_SECRET');
    this.livekitUrl = this.configService.getOrThrow<string>('LIVEKIT_URL');
    this.webhookReceiver = new WebhookReceiver(this.apiKey, this.apiSecret);
  }

  async createParticipantToken(
    roomName: string,
    participantIdentity: string,
    participantName: string,
  ): Promise<string> {
    const token = new AccessToken(this.apiKey, this.apiSecret, {
      identity: participantIdentity,
      name: participantName,
      ttl: '1h',
    });
    token.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
    });
    return token.toJwt();
  }

  async startRoomCompositeEgress(
    roomName: string,
    objectKey: string,
  ): Promise<{ egressId: string }> {
    const egressClient = new EgressClient(
      this.livekitUrl,
      this.apiKey,
      this.apiSecret,
    );

    const sourceDir = this.configService.get<string>(
      'RECORDING_SOURCE_DIR',
      './recordings-tmp',
    );
    const output = new EncodedFileOutput({
      fileType: EncodedFileType.MP4,
      filepath: path.posix.join(sourceDir, path.basename(objectKey)),
    });

    const info = await egressClient.startRoomCompositeEgress(roomName, output);
    return { egressId: info.egressId };
  }

  async verifyWebhook(
    rawBody: string,
    authHeader: string,
  ): Promise<LiveKitWebhookEvent> {
    const evt = await this.webhookReceiver.receive(rawBody, authHeader);
    return evt as unknown as LiveKitWebhookEvent;
  }
}
