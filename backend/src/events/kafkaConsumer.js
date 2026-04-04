'use strict';

const { Kafka } = require('kafkajs');
const SocketManager = require('./socketManager');

class KafkaConsumer {
  constructor() {
    this.consumer = null;
    this.enabled = process.env.KAFKA_ENABLED === 'true';
  }

  async connect(io) {
    if (!this.enabled) return;

    // Initialize SocketManager with the io instance if not already done
    if (io) SocketManager.initialize(io);

    const kafka = new Kafka({
      clientId: 'email-tracker-consumer',
      brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
    });

    this.consumer = kafka.consumer({ groupId: 'email-tracker-group' });
    await this.consumer.connect();

    await this.consumer.subscribe({ topics: ['email.opened', 'email.clicked'], fromBeginning: false });

    await this.consumer.run({
      eachMessage: async ({ topic, message }) => {
        try {
          const payload = JSON.parse(message.value.toString());
          if (topic === 'email.opened') {
            SocketManager.emitEmailOpened(payload.userId, payload);
          } else if (topic === 'email.clicked') {
            SocketManager.emitLinkClicked(payload.userId, payload);
          }
        } catch (err) {
          console.error('Kafka consumer error:', err);
        }
      },
    });

    console.log('✅ Kafka consumer running');
  }

  async disconnect() {
    if (this.consumer) await this.consumer.disconnect();
  }
}

module.exports = new KafkaConsumer();
