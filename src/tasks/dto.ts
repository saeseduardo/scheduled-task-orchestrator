import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsObject, IsString, MinLength } from 'class-validator';

export enum TaskKind {
  HTTP = 'HTTP',
  SCRIPT = 'SCRIPT',
}

export class CreateTaskDto {
  @ApiProperty({ example: 'Daily health check' })
  @IsString()
  @MinLength(3)
  name!: string;

  @ApiProperty({ enum: TaskKind })
  @IsEnum(TaskKind)
  type!: TaskKind;

  @ApiProperty({ example: { url: 'https://example.com/api/health', method: 'GET' } })
  @IsObject()
  payload!: Record<string, unknown>;

  @ApiProperty({ example: '2026-05-08T03:00:00.000Z' })
  @IsDateString()
  scheduledAt!: string;
}
