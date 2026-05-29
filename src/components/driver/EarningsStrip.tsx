import React from 'react';
import { navigate } from '../../router';
import './EarningsStrip.css';

type Props = {
  earnings: { today: number; week: number; month: number };
};

export default function EarningsStrip({ earnings }: Props) {
  return (
    <div className="earnings-bar">
      <div className="earnings-bar-header">
        <span className="earnings-bar-title">💰 Earnings</span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/driver/earnings')}>
          Details →
        </button>
      </div>
      <div className="earnings-grid">
        <div className="earnings-item">
          <div className="earnings-period">Today</div>
          <div className="earnings-amount">{earnings.today.toLocaleString()} CFA</div>
        </div>
        <div className="earnings-item">
          <div className="earnings-period">This week</div>
          <div className="earnings-amount">{earnings.week.toLocaleString()} CFA</div>
        </div>
        <div className="earnings-item">
          <div className="earnings-period">This month</div>
          <div className="earnings-amount">{earnings.month.toLocaleString()} CFA</div>
        </div>
      </div>
    </div>
  );
}
