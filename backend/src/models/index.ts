import { User } from './User';
import { Transaction } from './Transaction';
import { Budget } from './Budget';
import { ChatMessage } from './ChatMessage';
import { Memory } from './Memory';
import { Receipt } from './Receipt';

// Associations
User.hasMany(Transaction, { foreignKey: 'userId', as: 'transactions' });
Transaction.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(Budget, { foreignKey: 'userId', as: 'budgets' });
Budget.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(ChatMessage, { foreignKey: 'userId', as: 'chatMessages' });
ChatMessage.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(Memory, { foreignKey: 'userId', as: 'memories' });
Memory.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(Receipt, { foreignKey: 'userId', as: 'receipts' });
Receipt.belongsTo(User, { foreignKey: 'userId', as: 'user' });

Receipt.belongsTo(Transaction, { foreignKey: 'transactionId', as: 'transaction' });

export { User, Transaction, Budget, ChatMessage, Memory, Receipt };
