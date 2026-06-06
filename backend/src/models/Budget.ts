import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

interface BudgetAttributes {
  id: string;
  userId: string;
  category: string;
  monthlyLimit: number;
  createdAt?: Date;
  updatedAt?: Date;
}

interface BudgetCreationAttributes extends Optional<BudgetAttributes, 'id'> {}

export class Budget extends Model<BudgetAttributes, BudgetCreationAttributes> implements BudgetAttributes {
  public id!: string;
  public userId!: string;
  public category!: string;
  public monthlyLimit!: number;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Budget.init(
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
    category: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    monthlyLimit: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: 'budgets',
    indexes: [
      { unique: true, fields: ['user_id', 'category'] },
    ],
  }
);
