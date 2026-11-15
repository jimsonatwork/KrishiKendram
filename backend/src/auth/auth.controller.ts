import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';

import { AuthService } from './auth.service';
import { PasswordRecoveryService } from './password-recovery.service';

import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import {
  RequestPasswordRecoveryDto,
  ResetPasswordDto,
} from './dto/password-recovery.dto';

import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly passwordRecovery: PasswordRecoveryService,
  ) {}

  @Post('password-recovery/request')
  @UseGuards(ThrottlerGuard)
  @Throttle({ auth: { limit: 3, ttl: 60_000 } })
  requestPasswordRecovery(
    @Body() dto: RequestPasswordRecoveryDto,
    @Req() req: any,
  ) {
    return this.passwordRecovery.request(dto.email, req.ip, req.headers?.['user-agent']);
  }

  @Post('password-recovery/reset')
  @UseGuards(ThrottlerGuard)
  @Throttle({ auth: { limit: 5, ttl: 60_000 } })
  resetPassword(
    @Body() dto: ResetPasswordDto,
    @Req() req: any,
  ) {
    return this.passwordRecovery.reset(dto.token, dto.newPassword, req.ip, req.headers?.['user-agent']);
  }

  @Post('register')
  @UseGuards(ThrottlerGuard)
  @Throttle({ auth: { limit: 5, ttl: 60_000 } })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @UseGuards(ThrottlerGuard)
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  login(@Body() dto: LoginDto, @Req() req: any) {
    return this.authService.login(dto, req.headers?.['user-agent']);
  }

  @Post('refresh')
  @UseGuards(ThrottlerGuard)
  @Throttle({ auth: { limit: 20, ttl: 60_000 } })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto);
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  logout(
    @CurrentUser() user: { userId: string; sessionId: string },
  ) {
    return this.authService.logout(user.userId, user.sessionId);
  }

  @Get('sessions')
  @UseGuards(JwtAuthGuard)
  sessions(
    @CurrentUser() user: { userId: string; sessionId: string },
  ) {
    return this.authService.listSessions(user.userId, user.sessionId);
  }

  @Delete('sessions/:sessionId')
  @UseGuards(JwtAuthGuard)
  revokeSession(
    @CurrentUser() user: { userId: string },
    @Param('sessionId') sessionId: string,
  ) {
    return this.authService.revokeSession(user.userId, sessionId);
  }

  @Post('sessions/revoke-others')
  @UseGuards(JwtAuthGuard)
  revokeOtherSessions(
    @CurrentUser() user: { userId: string; sessionId: string },
  ) {
    return this.authService.revokeOtherSessions(user.userId, user.sessionId);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(
    @CurrentUser() user: { userId: string },
  ) {
    return this.authService.me(user.userId);
  }
}
