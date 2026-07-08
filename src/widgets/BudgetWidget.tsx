import { FlexWidget, TextWidget, SvgWidget } from 'react-native-android-widget';

interface BudgetWidgetProps {
  listTitle: string; 
  totalSpent: number;
  budget: number;
}

export const BudgetWidget = ({ totalSpent, budget }: BudgetWidgetProps) => {
  const displayBudget = Math.round(budget);
  const displaySpent = Math.round(totalSpent);

  const percentage = displayBudget > 0 ? Math.min(100, Math.max(0, (displaySpent / displayBudget) * 100)) : 0;

  const radius = 16; 
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  const smallCircleSvg = `
    <svg width="40" height="40" viewBox="0 0 40 40">
      <circle cx="20" cy="20" r="${radius}" stroke="#1E222D" stroke-width="4" fill="none" />
      <circle cx="20" cy="20" r="${radius}" stroke="#FFFFFF" stroke-width="4" fill="none" 
        stroke-dasharray="${circumference}" 
        stroke-dashoffset="${strokeDashoffset}" 
        stroke-linecap="round" 
        transform="rotate(-90 20 20)" 
      />
    </svg>
  `;

  const plusSvg = `
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 5v14"/>
      <path d="M5 12h14"/>
    </svg>
  `;

  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#000000', 
        borderRadius: 28,             
        paddingHorizontal: 20,         
        paddingVertical: 22,          
        flexDirection: 'column',        
        justifyContent: 'center', 
      }}
    >
      {/* ROW 1: Budget & Indicator Circle */}
      <FlexWidget 
        style={{ 
          flexDirection: 'row', 
          justifyContent: 'space-between', 
          alignItems: 'flex-end', 
          width: 'match_parent' 
        }}
      >
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget text="Budget" style={{ color: '#8B95A5', fontSize: 14, marginBottom: 2 }} maxLines={1} />
          <TextWidget 
            text={`₹${displayBudget.toLocaleString('en-IN')}`} 
            style={{ color: '#FFFFFF', fontSize: 23, fontWeight: 'bold' }} 
            maxLines={1} 
          />
        </FlexWidget>

        <SvgWidget svg={smallCircleSvg} style={{ width: 40, height: 40 }} />
      </FlexWidget>

      {/* Perfectly balanced middle spacer */}
      <FlexWidget style={{ height: 28 }} />

      {/* ROW 2: Spent & Plus Button */}
      <FlexWidget 
        style={{ 
          flexDirection: 'row', 
          justifyContent: 'space-between', 
          alignItems: 'flex-end', 
          width: 'match_parent' 
        }}
      >
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget text="Spent" style={{ color: '#8B95A5', fontSize: 14, marginBottom: 2 }} maxLines={1} />
          <TextWidget 
            text={`₹${displaySpent.toLocaleString('en-IN')}`} 
            style={{ color: '#FFFFFF', fontSize: 23, fontWeight: 'bold' }} 
            maxLines={1} 
          />
        </FlexWidget>

        <FlexWidget
          clickAction="spendwise://quick-add"
          style={{ 
            width: 40, height: 40,      
            borderRadius: 20,           
            backgroundColor: '#141824', 
            alignItems: 'center', 
            justifyContent: 'center' 
          }}
        >
          <SvgWidget 
            svg={plusSvg} 
            style={{ width: 22, height: 22 }}
          />
        </FlexWidget>
      </FlexWidget>

    </FlexWidget>
  );
};