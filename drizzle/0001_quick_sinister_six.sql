CREATE TABLE `alerts` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`alertType` enum('large_trade','net_flow_imbalance','volume_spike') NOT NULL,
	`message` text NOT NULL,
	`severity` enum('info','warning','critical') NOT NULL DEFAULT 'info',
	`metadata` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `alerts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `flowStats` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`timeWindow` int NOT NULL,
	`timestamp` timestamp NOT NULL,
	`totalInflow` decimal(30,2) NOT NULL DEFAULT '0',
	`totalOutflow` decimal(30,2) NOT NULL DEFAULT '0',
	`netFlow` decimal(30,2) NOT NULL DEFAULT '0',
	`tradeCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `flowStats_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `trades` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`tradeId` varchar(64) NOT NULL,
	`symbol` varchar(20) NOT NULL DEFAULT 'BTCUSDT',
	`price` decimal(20,8) NOT NULL,
	`quantity` decimal(20,8) NOT NULL,
	`amount` decimal(30,2) NOT NULL,
	`flowType` enum('inflow','outflow') NOT NULL,
	`isBuyerMaker` int NOT NULL,
	`tradeTime` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `trades_id` PRIMARY KEY(`id`),
	CONSTRAINT `trades_tradeId_unique` UNIQUE(`tradeId`)
);
--> statement-breakpoint
CREATE TABLE `userSettings` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`largeTradeThreshold` decimal(20,2) NOT NULL DEFAULT '100000',
	`netFlowThreshold` decimal(5,2) NOT NULL DEFAULT '0.20',
	`volumeSpikeMultiplier` decimal(5,2) NOT NULL DEFAULT '2.00',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `userSettings_id` PRIMARY KEY(`id`)
);
