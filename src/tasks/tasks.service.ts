import { InjectQueue } from '@nestjs/bullmq';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TaskStatus } from '@prisma/client';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTaskDto } from './dto';

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue('scheduled-tasks') private readonly queue: Queue,
  ) {}

  async create(userId: string, dto: CreateTaskDto) {
    const scheduledAt = new Date(dto.scheduledAt);
    const delay = scheduledAt.getTime() - Date.now();
    if (Number.isNaN(scheduledAt.getTime()) || delay < 0) throw new BadRequestException('scheduledAt must be a future date');

    const task = await this.prisma.task.create({
      data: { userId, name: dto.name, type: dto.type, payload: dto.payload as Prisma.InputJsonValue, scheduledAt },
    });
    await this.queue.add('execute-task', { taskId: task.id }, { delay, attempts: 3, backoff: { type: 'exponential', delay: 5000 } });
    return task;
  }

  list(userId: string) {
    return this.prisma.task.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, include: { executions: true } });
  }

  async cancel(userId: string, taskId: string) {
    const task = await this.prisma.task.findFirst({ where: { id: taskId, userId } });
    if (!task) throw new NotFoundException('Task not found');
    return this.prisma.task.update({ where: { id: taskId }, data: { status: TaskStatus.CANCELLED } });
  }
}
