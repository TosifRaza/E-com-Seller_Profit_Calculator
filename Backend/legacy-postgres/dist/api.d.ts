import { IncomingMessage } from 'node:http';
export declare function createApi(connectionString: string): Promise<{
    server: import("http").Server<typeof IncomingMessage, typeof import("http").ServerResponse>;
    close: () => Promise<void>;
}>;
