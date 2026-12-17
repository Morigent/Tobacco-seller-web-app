export type UserRole = 'admin' | 'sales';
export interface UserRecord {
    id: string;
    identifier: string;
    phone?: string;
    name: string;
    role: UserRole;
    area?: string;
    region?: 'KALTARA' | 'WAHAU';
    passwordHash: string;
}
export type PublicUser = Omit<UserRecord, 'passwordHash'>;
export declare class UsersService {
    private readonly users;
    constructor();
    findByIdentifier(rawIdentifier: string): UserRecord | undefined;
    findById(id: string): UserRecord | undefined;
    toPublicUser(user: UserRecord): PublicUser;
}
