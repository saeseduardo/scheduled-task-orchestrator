import { TaskStatus, TaskType } from '@prisma/client';
import { Job, Worker } from 'bullmq';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import pino from 'pino';
import { PrismaService } from '../prisma/prisma.service';

const execFileAsync = promisify(execFile);
const logger = pino({ name: 'task-worker' });
const prisma = new PrismaService();

async function executeTask(taskId: string) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task || task.status === TaskStatus.CANCELLED) return;

  const execution = await prisma.execution.create({ data: { taskId, status: TaskStatus.RUNNING } });
  await prisma.task.update({ where: { id: taskId }, data: { status: TaskStatus.RUNNING, attempts: { increment: 1 } } });

  try {
    let result: unknown;
    if (task.type === TaskType.HTTP) {
      const payload = task.payload as { url?: string; method?: string; body?: unknown; headers?: Record<string, string> };
      if (!payload.url) throw new Error('HTTP task requires payload.url');
      const response = await fetch(payload.url, {
        method: payload.method ?? 'GET',
        headers: { 'content-type': 'application/json', ...(payload.headers ?? {}) },
        body: payload.body ? JSON.stringify(payload.body) : undefined,
      });
      result = { status: response.status, body: await response.text() };
    } else {
      const payload = task.payload as { command?: string; args?: string[] };
      if (!payload.command) throw new Error('SCRIPT task requires payload.command');
      const allowed = ['node', 'python', 'python3'];
      if (!allowed.includes(payload.command)) throw new Error('Command is not allowed');
      const { stdout, stderr } = await execFileAsync(payload.command, payload.args ?? [], { timeout: 30000 });
      result = { stdout, stderr };
    }

    await prisma.execution.update({ where: { id: execution.id }, data: { status: TaskStatus.SUCCESS, finishedAt: new Date(), logs: JSON.stringify(result) } });
    await prisma.task.update({ where: { id: taskId }, data: { status: TaskStatus.SUCCESS, lastResult: result as object } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown worker error';
    logger.error({ taskId, error: message }, 'task execution failed');
    await prisma.execution.update({ where: { id: execution.id }, data: { status: TaskStatus.FAILED, finishedAt: new Date(), error: message } });
    await prisma.task.update({ where: { id: taskId }, data: { status: TaskStatus.FAILED, lastError: message } });
    throw error;
  }
}

async function bootstrap() {
  await prisma.$connect();
  new Worker('scheduled-tasks', async (job: Job<{ taskId: string }>) => executeTask(job.data.taskId), {
    connection: { host: process.env.REDIS_HOST ?? 'localhost', port: Number(process.env.REDIS_PORT ?? 6379) },
  });
  logger.info('worker started');
}

bootstrap();
