import { Test } from '@nestjs/testing';
import { TasksService } from '../src/tasks/tasks.service';

describe('TasksService', () => {
  it('is defined', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        TasksService,
        { provide: 'BullQueue_scheduled-tasks', useValue: { add: jest.fn() } },
        { provide: 'PrismaService', useValue: {} },
      ],
    }).compile();

    expect(moduleRef.get(TasksService)).toBeDefined();
  });
});
