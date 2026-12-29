CREATE TABLE records (id TEXT PRIMARY KEY, body TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE commits (revision INTEGER PRIMARY KEY);
--> statement-breakpoint
CREATE TABLE sessions (token TEXT PRIMARY KEY, account TEXT NOT NULL, expiry INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE throttle (id TEXT PRIMARY KEY, hits INTEGER NOT NULL);
