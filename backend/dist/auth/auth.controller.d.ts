import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { AuthenticatedRequest } from './jwt-auth.guard';
export declare class AuthController {
    private readonly authService;
    constructor(authService: AuthService);
    login(dto: LoginDto): Promise<{
        accessToken: string;
        expiresIn: number;
        user: import("../users/users.service").PublicUser;
    }>;
    me(req: AuthenticatedRequest): Promise<{
        user: import("../users/users.service").PublicUser | undefined;
        issuedAt: string | undefined;
        cached: boolean;
    }>;
    logout(req: AuthenticatedRequest): Promise<{
        message: string;
    }>;
}
