import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { JwtUser } from '../common/jwt-user';

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): JwtUser => {
  return ctx.switchToHttp().getRequest<{ user: JwtUser }>().user;
});
