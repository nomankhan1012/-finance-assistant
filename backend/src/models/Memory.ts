import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

interface MemoryAttributes {
  id: string;
  userId: string;
  key: string;
  value: string;
  source: string; // 'user_stated' | 'ai_extracted'
  createdAt?: Date;
  updatedAt?: Date;
}

interface MemoryCreationAttributes extends Optional<MemoryAttributes, 'id' | 'source'> {}

export class Memory extends Model<MemoryAttributes, MemoryCreationAttributes> implements MemoryAttributes {
  public id!: string;
  public userId!: string;
  public key!: string;
  public value!: string;
  public source!: string;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Memory.init(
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
    key: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    value: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    source: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: 'ai_extracted',
    },
  },
  {
    sequelize,
    tableName: 'memories',
    indexes: [
      { fields: ['user_id'] },
      { unique: true, fields: ['user_id', 'key'] },
    ],
  }
);
