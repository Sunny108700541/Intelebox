'use strict';

const { Kafka } = require('kafkajs');

class KafkaProducer {
  constructor() {
    this.producer = null;
    this.enabled = process.env.KAFKA_ENABLED === 'true';
  }

  async connect() {
    if (!this.enabled) {
      console.log('ℹ️  Kafka disabled — events processed synchronously');
      return;
    }
    const kafka = new Kafka({
      clientId: 'email-tracker',
      brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
    });
    this.producer = kafka.producer();
    await this.producer.connect();
    console.log('✅ Kafka producer connected');
  }

  async send(topic, message) {
    if (!this.enabled || !this.producer) return false;
    await this.producer.send({
      topic,
      messages: [{ value: JSON.stringify(message) }],
    });
    return true;
  }

  async disconnect() {
    if (this.producer) await this.producer.disconnect();
  }
}

module.exports = new KafkaProducer();
