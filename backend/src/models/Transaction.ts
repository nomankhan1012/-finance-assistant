import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

interface TransactionAttributes {
  id: string;
  userId: string;
  merchant: string;
  category: string;
  amount: number;
  transactionDate: Date;
  description: string;
  source: string; // 'csv_import' | 'receipt_scan' | 'manual'
  deduplicationHash: string;
  createdAt?: Date;
  updatedAt?: Date;
}

interface TransactionCreationAttributes extends Optional<TransactionAttributes, 'id' | 'description' | 'deduplicationHash'> {}

export class Transaction extends Model<TransactionAttributes, TransactionCreationAttributes> implements TransactionAttributes {
  public id!: string;
  public userId!: string;
  public merchant!: string;
  public category!: string;
  public amount!: number;
  public transactionDate!: Date;
  public description!: string;
  public source!: string;
  public deduplicationHash!: string;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Transaction.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onDelete: 'CASCADE',
    },
    merchant: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    category: {
      type: DataTypes.STRING(100),
      allowNull: false,
      defaultValue: 'uncategorized',
    },
    amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
    },
    transactionDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
      defaultValue: '',
    },
    source: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: 'manual',
    },
    deduplicationHash: {
      type: DataTypes.STRING(64),
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'transactions',
    indexes: [
      { fields: ['user_id', 'transaction_date'] },
      { fields: ['user_id', 'merchant'] },
      { fields: ['user_id', 'category'] },
      { unique: true, fields: ['user_id', 'deduplication_hash'] },
    ],
  }
);
