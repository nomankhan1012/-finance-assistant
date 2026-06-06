import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

interface ReceiptAttributes {
  id: string;
  userId: string;
  imageUrl: string;
  merchant: string | null;
  amount: number | null;
  receiptDate: Date | null;
  items: object | null;
  confidenceScore: number;
  transactionId: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

interface ReceiptCreationAttributes extends Optional<ReceiptAttributes, 'id' | 'merchant' | 'amount' | 'receiptDate' | 'items' | 'confidenceScore' | 'transactionId'> {}

export class Receipt extends Model<ReceiptAttributes, ReceiptCreationAttributes> implements ReceiptAttributes {
  public id!: string;
  public userId!: string;
  public imageUrl!: string;
  public merchant!: string | null;
  public amount!: number | null;
  public receiptDate!: Date | null;
  public items!: object | null;
  public confidenceScore!: number;
  public transactionId!: string | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Receipt.init(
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
    imageUrl: {
      type: DataTypes.STRING(500),
      allowNull: false,
    },
    merchant: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: true,
    },
    receiptDate: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    items: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    confidenceScore: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 0,
    },
    transactionId: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: 'transactions', key: 'id' },
    },
  },
  {
    sequelize,
    tableName: 'receipts',
    indexes: [
      { fields: ['user_id'] },
    ],
  }
);
