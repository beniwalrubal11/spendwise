import { registerRootComponent } from 'expo';
import App from './src/App';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { BudgetWidget } from './src/widgets/BudgetWidget';
import { Linking } from 'react-native';

registerWidgetTaskHandler((props) => {
  // Check if the user tapped our custom button (Match the string exactly!)
  if (props.clickAction === 'spendwise://quick-add') {
    // Fire a deep link to wake up the app directly into modal mode
    Linking.openURL('spendwise://quick-add');
    return;
  }

  return (
    <BudgetWidget 
      listTitle={props.widgetInfo?.listTitle || "SpendWise Active Budget"} 
      totalSpent={props.widgetInfo?.totalSpent || 0} 
      budget={props.widgetInfo?.budget || 0} 
    />
  );
});

registerRootComponent(App);