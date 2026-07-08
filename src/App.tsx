import { useState, useRef, useMemo, useEffect } from 'react';
import { BudgetWidget } from './widgets/BudgetWidget';
import { 
  StyleSheet, Text, View, ScrollView, 
  TouchableOpacity, Modal, TextInput, SafeAreaView, Platform,
  LayoutAnimation, UIManager, Switch, Animated, useWindowDimensions, StatusBar, Pressable, Linking, ActivityIndicator, Alert, Keyboard, InteractionManager, Easing
} from 'react-native';
import { 
  Calendar, Coffee, ShoppingBag, Tv, 
  Fuel, Ticket, Dumbbell, BookOpen, 
  Plus, Home, List as ListIcon, Settings, X, Trash2, Moon, ChevronRight, Pencil, LogOut, User as UserIcon
} from 'lucide-react-native';

import { requestWidgetUpdate } from 'react-native-android-widget';

// --- Firebase Imports ---
import { auth, db } from './config/firebase'; 
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile, signOut, type User } from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type Category = 'Food & Drink' | 'Shopping' | 'Subscriptions' | 'Transport' | 'Entertainment' | 'Health';
type TabName = 'Home' | 'Lists' | 'Settings';

interface Expense { id: string; name: string; category: Category; amount: number; date: string; }
interface BudgetList { id: string; title: string; budget: number; expenses: Expense[]; }

const initialExpenses: Expense[] = [
  { id: '1', name: 'Coffee', category: 'Food & Drink', amount: 5.50, date: 'Oct 26' },
  { id: '2', name: 'Groceries', category: 'Shopping', amount: 85.20, date: 'Oct 25' },
];

export default function App() {
  const { width: screenWidth } = useWindowDimensions();

  const updateWidgetData = async (listTitle: string, total: number, budget: number) => {
    try {
      if (Platform.OS === 'android') {
        requestWidgetUpdate({
          widgetName: 'SpendWiseBudgetWidget',
          renderWidget: () => <BudgetWidget listTitle={listTitle} totalSpent={total} budget={budget} />,
        });
      }
    } catch (error) {
      console.log('Error updating shared widget systems:', error);
    }
  };

  const [activeTab, setActiveTab] = useState<TabName>('Home');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [budgetLists, setBudgetLists] = useState<BudgetList[]>([
    { id: 'list-1', title: 'Local Budget', budget: 5000, expenses: initialExpenses }
  ]);
  const [activeListId, setActiveListId] = useState<string | null>('list-1');
  
  const [actionExpenseId, setActionExpenseId] = useState<string | null>(null);
  const [actionListId, setActionListId] = useState<string | null>(null);

  const translateX = useRef(new Animated.Value(0)).current;
  const keyboardOffset = useRef(new Animated.Value(0)).current; 

  // Modals
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isListModalOpen, setIsListModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<Category>('Food & Drink');
  const [newAmount, setNewAmount] = useState('');
  const [newListTitle, setNewListTitle] = useState('');
  const [newListBudget, setNewListBudget] = useState('');

  // Auth & Cloud State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [isSignUpMode, setIsSignUpMode] = useState(false);
  
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authConfirmPassword, setAuthConfirmPassword] = useState('');
  
  const isFetchingRef = useRef(true);

  const animateLayout = () => LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

  // --- CUSTOM 60FPS KEYBOARD ANIMATION ---
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const offset = e.endCoordinates ? e.endCoordinates.height / 2.2 : 150;
      Animated.spring(keyboardOffset, {
        toValue: -offset,
        useNativeDriver: true, 
        damping: 24,
        stiffness: 250,
        mass: 0.8
      }).start();
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      Animated.spring(keyboardOffset, {
        toValue: 0,
        useNativeDriver: true,
        damping: 24,
        stiffness: 250,
        mass: 0.8
      }).start();
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      animateLayout();
      setCurrentUser(user);
      
      if (user) {
        isFetchingRef.current = true; 
        try {
          const docRef = doc(db, 'users', user.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.budgetLists && data.budgetLists.length > 0) {
              setBudgetLists(data.budgetLists);
              setActiveListId(data.budgetLists[0].id);
            }
          } else {
            await setDoc(docRef, { budgetLists });
          }
        } catch (error) {
          console.error("Error fetching cloud data:", error);
        } finally {
          setTimeout(() => { isFetchingRef.current = false; }, 1000); 
        }
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const syncData = async () => {
      if (!isFetchingRef.current && currentUser) {
        try {
          await setDoc(doc(db, 'users', currentUser.uid), { budgetLists });
        } catch (error) {
          console.error("Error saving to cloud:", error);
        }
      }
    };
    syncData();
  }, [budgetLists]); 

  useEffect(() => {
    const handleDeepLink = (url: string | null) => {
      if (url === 'spendwise://quick-add') {
        setActiveTab('Home');
        setEditingExpenseId(null);
        setNewName(''); setNewAmount('');
        setIsExpenseModalOpen(true);
      } else if (url === 'spendwise://home') {
        setActiveTab('Home');
        setIsExpenseModalOpen(false); 
      }
    };
    Linking.getInitialURL().then(handleDeepLink);
    const subscription = Linking.addEventListener('url', (event) => handleDeepLink(event.url));
    return () => subscription.remove();
  }, []);

  const activeList = budgetLists.find(list => list.id === activeListId);
  const activeTotalAmount = activeList?.expenses.reduce((sum, exp) => sum + exp.amount, 0) || 0;

  const colors = useMemo(() => ({
    bg: isDarkMode ? '#121212' : '#F2F4F7',
    card: isDarkMode ? '#1c1c1c' : '#ffffff',
    textMain: isDarkMode ? '#ffffff' : '#1f2937',
    textSub: isDarkMode ? '#a1a1aa' : '#6b7280',
    border: isDarkMode ? '#2d2d2d' : '#f3f4f6',
    iconBg: isDarkMode ? '#2d2d2d' : '#f3f4f6',
    navBg: isDarkMode ? '#1c1c1c' : '#ffffff',
    activeNavText: isDarkMode ? '#ffffff' : '#1e293b',
    inactiveNavText: isDarkMode ? '#52525b' : '#9ca3af',
    pillBg: isDarkMode ? 'rgba(28,28,28,0.85)' : 'rgba(255,255,255,0.65)',
    pillBorder: isDarkMode ? 'rgba(255,255,255,0.05)' : 'rgba(255, 255, 255, 0.6)',
    plusBg: isDarkMode ? '#ffffff' : '#1e293b',
    plusIcon: isDarkMode ? '#121212' : '#ffffff',
    inputBg: isDarkMode ? '#121212' : '#f9fafb',
    chipActive: isDarkMode ? '#ffffff' : '#1e293b',
    chipActiveText: isDarkMode ? '#121212' : '#ffffff',
    actionIcon: isDarkMode ? '#d4d4d8' : '#4b5563', 
    red: '#ef4444',
  }), [isDarkMode]);

  const styles = useMemo(() => getStyles(colors), [colors]);

  const switchTab = (tab: TabName, index: number) => {
    translateX.stopAnimation();
    
    // THE FIX: useNativeDriver: false prevents the ghost hitbox bug entirely
    Animated.timing(translateX, { 
      toValue: -screenWidth * index, 
      useNativeDriver: false, // <-- This forces hitboxes to update alongside the visual slide
      duration: 250,
      easing: Easing.linear,
    }).start();

    setActiveTab(tab); 
    
    InteractionManager.runAfterInteractions(() => {
      setActionExpenseId(null); 
      setActionListId(null);
    });
  };

  const handleAuthSubmit = async () => {
    if (!authEmail || !authPassword) {
      Alert.alert('Missing Info', 'Please provide an email and password.');
      return;
    }

    setAuthLoading(true);
    try {
      if (!isSignUpMode) {
        await signInWithEmailAndPassword(auth, authEmail, authPassword);
        setIsAuthModalOpen(false);
        resetAuthForm();
      } else {
        if (!authName) { Alert.alert('Missing Info', 'Please introduce your name.'); setAuthLoading(false); return; }
        if (authPassword !== authConfirmPassword) { Alert.alert('Password Mismatch', 'Passwords do not match.'); setAuthLoading(false); return; }

        const credentials = await createUserWithEmailAndPassword(auth, authEmail, authPassword);
        await updateProfile(credentials.user, { displayName: authName });
        
        await signOut(auth); 
        setIsSignUpMode(false);
        setAuthPassword(''); 
        setAuthConfirmPassword('');
        Alert.alert('Account Created!', 'Please log in with your new email and password.');
      }
    } catch (error: any) {
      Alert.alert('Authentication Error', error.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const executeLogout = async () => {
    await signOut(auth);
    setIsLogoutModalOpen(false);
  };

  const resetAuthForm = () => {
    setAuthName(''); setAuthEmail(''); setAuthPassword(''); setAuthConfirmPassword(''); setIsSignUpMode(false);
  };

  const handleSaveExpense = () => {
    if (!newName || !newAmount || !activeListId) return;
    animateLayout();

    if (editingExpenseId) {
      setBudgetLists(prev => prev.map(list => {
        if (list.id === activeListId) {
          return { ...list, expenses: list.expenses.map(e => e.id === editingExpenseId ? { ...e, name: newName, category: newCategory, amount: parseFloat(newAmount) } : e) };
        }
        return list;
      }));
    } else {
      const newExp: Expense = {
        id: Math.random().toString(36).substr(2, 9), name: newName, category: newCategory, amount: parseFloat(newAmount), date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) 
      };
      setBudgetLists(prev => prev.map(list => list.id === activeListId ? { ...list, expenses: [newExp, ...list.expenses] } : list));
    }

    if (activeList) {
      const updatedTotal = activeList.expenses.reduce((sum, exp) => sum + exp.amount, 0) + parseFloat(newAmount);
      updateWidgetData(activeList.title, updatedTotal, activeList.budget);
    }
    setIsExpenseModalOpen(false); setNewName(''); setNewAmount(''); setEditingExpenseId(null);
  };

  const openExpenseEditor = (expense: Expense) => {
    setEditingExpenseId(expense.id); setNewName(expense.name); setNewCategory(expense.category); setNewAmount(expense.amount.toString());
    setIsExpenseModalOpen(true); setActionExpenseId(null);
  };

  const deleteExpense = (expenseId: string) => {
    animateLayout();
    setBudgetLists(prev => prev.map(list => {
      if (list.id === activeListId) {
        const remainingExpenses = list.expenses.filter(e => e.id !== expenseId);
        const newTotal = remainingExpenses.reduce((sum, exp) => sum + exp.amount, 0);
        updateWidgetData(list.title, newTotal, list.budget);
        return { ...list, expenses: remainingExpenses };
      }
      return list;
    }));
    setActionExpenseId(null);
  };
  
  const handleSaveList = () => {
    if (!newListTitle || !newListBudget) return;
    animateLayout();
    if (editingListId) {
      setBudgetLists(prev => prev.map(list => list.id === editingListId ? { ...list, title: newListTitle, budget: parseFloat(newListBudget) } : list));
    } else {
      const newList: BudgetList = { id: Math.random().toString(36).substr(2, 9), title: newListTitle, budget: parseFloat(newListBudget), expenses: [] };
      setBudgetLists([newList, ...budgetLists]); setActiveListId(newList.id); switchTab('Home', 0);
    }
    setIsListModalOpen(false); setNewListTitle(''); setNewListBudget(''); setEditingListId(null);
  };

  const openListEditor = (list: BudgetList) => {
    setEditingListId(list.id); setNewListTitle(list.title); setNewListBudget(list.budget.toString());
    setIsListModalOpen(true); setActionListId(null);
  };

  const deleteList = (id: string) => {
    animateLayout();
    const updatedLists = budgetLists.filter(list => list.id !== id);
    setBudgetLists(updatedLists);
    if (activeListId === id) setActiveListId(updatedLists.length > 0 ? updatedLists[0].id : null);
    setActionListId(null);
  };

  const renderHome = () => {
    if (!activeList) return (
      <View style={[styles.pageContainer, { width: screenWidth }]}><View style={styles.emptyState}><Text style={styles.emptyStateText}>No active budget list.</Text></View></View>
    );

    return (
      <View style={[styles.pageContainer, { width: screenWidth }]}>
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.title}>SpendWise</Text>
              <Text style={styles.listHeaderTitle}>{activeList.title} (₹{activeList.budget.toLocaleString('en-IN')})</Text>
            </View>
            <TouchableOpacity style={styles.iconButton}><Calendar size={20} color={colors.textMain} /></TouchableOpacity>
          </View>
        </View>

        <ScrollView style={styles.scrollContainer} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.cardContainer}>
            {activeList.expenses.map((expense, index) => {
              const isActionsOpen = actionExpenseId === expense.id;
              return (
                <TouchableOpacity 
                  key={expense.id} activeOpacity={0.7} delayLongPress={250} 
                  onPress={() => setActionExpenseId(null)} onLongPress={() => { animateLayout(); setActionExpenseId(expense.id); }}
                  style={[styles.expenseItem, index !== activeList.expenses.length - 1 && styles.borderBottom]}
                >
                  <View style={styles.leftSection}>
                    <View style={styles.iconCircle}>
                      {(() => {
                        switch (expense.category) {
                          case 'Food & Drink': return <Coffee size={18} color={colors.textSub} />;
                          case 'Shopping': return <ShoppingBag size={18} color={colors.textSub} />;
                          case 'Subscriptions': return <Tv size={18} color={colors.textSub} />;
                          case 'Transport': return <Fuel size={18} color={colors.textSub} />;
                          case 'Entertainment': return <Ticket size={18} color={colors.textSub} />;
                          case 'Health': return <Dumbbell size={18} color={colors.textSub} />;
                          default: return <BookOpen size={18} color={colors.textSub} />;
                        }
                      })()}
                    </View>
                    <View><Text style={styles.expenseName}>{expense.name}</Text><Text style={styles.expenseCategory}>{expense.category}</Text></View>
                  </View>
                  {isActionsOpen ? (
                    <View style={styles.inlineActions}>
                      <TouchableOpacity onPress={() => openExpenseEditor(expense)} style={styles.actionBtn}><Pencil size={20} color={colors.actionIcon} /></TouchableOpacity>
                      <TouchableOpacity onPress={() => deleteExpense(expense.id)} style={styles.actionBtn}><Trash2 size={20} color={colors.actionIcon} /></TouchableOpacity>
                    </View>
                  ) : (
                    <View style={styles.rightSection}><Text style={styles.expenseAmount}>₹{expense.amount.toFixed(2)}</Text><Text style={styles.expenseDate}>{expense.date}</Text></View>
                  )}
                </TouchableOpacity>
              );
            })}
            {activeList.expenses.length === 0 && <Text style={styles.emptyListText}>No expenses yet.</Text>}
          </View>
        </ScrollView>

        <View style={styles.floatingContainer} pointerEvents="box-none">
          <View style={styles.totalPill}>
            <Text style={styles.totalLabel}>TOTAL:  </Text>
            <Text style={[styles.totalValue, activeTotalAmount > activeList.budget ? styles.textRed : {}]}>₹{activeTotalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</Text>
          </View>
          <TouchableOpacity style={styles.plusButton} onPress={() => { setEditingExpenseId(null); setNewName(''); setNewAmount(''); setIsExpenseModalOpen(true); }}>
            <Plus size={28} color={colors.plusIcon} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderLists = () => (
    <View style={[styles.pageContainer, { width: screenWidth }]}>
      <View style={styles.header}><View style={styles.headerRow}><Text style={styles.title}>Lists</Text></View></View>
      <ScrollView style={styles.scrollContainer} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.cardContainer}>
          {budgetLists.map((list, index) => {
            const listTotal = list.expenses.reduce((sum, exp) => sum + exp.amount, 0);
            const isActionsOpen = actionListId === list.id;
            return (
              <TouchableOpacity 
                key={list.id} activeOpacity={0.7} delayLongPress={250} 
                onPress={() => {
                  if (actionListId) { setActionListId(null); return; }
                  animateLayout(); setActiveListId(list.id); switchTab('Home', 0);
                }}
                onLongPress={() => { animateLayout(); setActionListId(list.id); }}
                style={[styles.expenseItem, index !== budgetLists.length - 1 && styles.borderBottom]}
              >
                <View style={styles.leftSection}>
                  <View style={styles.iconCircle}><ListIcon size={18} color={colors.textSub} /></View>
                  <View><Text style={styles.expenseName}>{list.title}</Text><Text style={styles.expenseCategory}>Budget: ₹{list.budget}</Text></View>
                </View>
                {isActionsOpen ? (
                  <View style={styles.inlineActions}>
                    <TouchableOpacity onPress={() => openListEditor(list)} style={styles.actionBtn}><Pencil size={20} color={colors.actionIcon} /></TouchableOpacity>
                    <TouchableOpacity onPress={() => deleteList(list.id)} style={styles.actionBtn}><Trash2 size={20} color={colors.actionIcon} /></TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.rightSection}>
                    <Text style={[styles.expenseAmount, listTotal > list.budget && styles.textRed]}>₹{listTotal.toFixed(2)}</Text>
                    <Text style={styles.expenseDate}>{list.expenses.length} Items</Text>
                  </View>
                )}
              </TouchableOpacity>
            )
          })}
        </View>
      </ScrollView>
      <View style={styles.floatingContainer} pointerEvents="box-none">
        <View style={{ flex: 1 }} /> 
        <TouchableOpacity style={styles.plusButton} onPress={() => { setEditingListId(null); setNewListTitle(''); setNewListBudget(''); setIsListModalOpen(true); }}>
          <Plus size={28} color={colors.plusIcon} />
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderSettings = () => (
    <View style={[styles.pageContainer, { width: screenWidth }]}>
      <View style={styles.header}><View style={styles.headerRow}><Text style={styles.title}>Settings</Text></View></View>
      <ScrollView style={styles.scrollContainer} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.profileCard}>
          <View style={styles.profileAvatar}><UserIcon size={24} color={colors.textMain} /></View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{currentUser ? (currentUser.displayName || 'SpendWise User') : 'Guest Account'}</Text>
            <Text style={styles.profileEmail}>{currentUser ? currentUser.email : 'Log in to backup and sync data'}</Text>
          </View>
        </View>
        <View style={[styles.cardContainer, { marginTop: 20 }]}>
          <View style={[styles.expenseItem, styles.borderBottom]}>
            <View style={styles.leftSection}>
              <View style={styles.iconCircle}><Moon size={18} color={colors.textSub} /></View>
              <Text style={styles.expenseName}>Dark Mode</Text>
            </View>
            <Switch value={isDarkMode} onValueChange={(val) => { animateLayout(); setIsDarkMode(val); }} trackColor={{ false: "#e5e7eb", true: "#ffffff" }} thumbColor={isDarkMode ? "#121212" : "#ffffff"} />
          </View>
          <TouchableOpacity style={[styles.expenseItem, styles.borderBottom]}>
            <View style={styles.leftSection}><View style={styles.iconCircle}><Settings size={18} color={colors.textSub} /></View><Text style={styles.expenseName}>Account Preferences</Text></View>
            <ChevronRight size={20} color={colors.textSub} />
          </TouchableOpacity>
        </View>
        <View style={styles.authContainer}>
          {currentUser ? (
            <TouchableOpacity style={styles.logoutBtnFull} onPress={() => setIsLogoutModalOpen(true)}>
              <LogOut size={18} color={colors.red} style={{ marginRight: 8 }} />
              <Text style={styles.logoutBtnText}>Log Out</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.loginBtnFull} onPress={() => { resetAuthForm(); setIsAuthModalOpen(true); }}>
              <Text style={styles.loginBtnText}>Log In to Sync</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} backgroundColor={colors.bg} />
      
      <Animated.View style={[styles.sliderContainer, { width: screenWidth * 3, transform: [{ translateX }] }]}>
        {renderHome()}
        {renderLists()}
        {renderSettings()}
      </Animated.View>
      
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem} onPress={() => switchTab('Home', 0)}><Home size={24} color={activeTab === 'Home' ? colors.activeNavText : colors.inactiveNavText} /></TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => switchTab('Lists', 1)}><ListIcon size={24} color={activeTab === 'Lists' ? colors.activeNavText : colors.inactiveNavText} /></TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => switchTab('Settings', 2)}><Settings size={24} color={activeTab === 'Settings' ? colors.activeNavText : colors.inactiveNavText} /></TouchableOpacity>
      </View>

      <Modal visible={isExpenseModalOpen} animationType="fade" transparent={true}>
        <Pressable style={styles.modalOverlay} onPress={() => setIsExpenseModalOpen(false)}>
          <Animated.View style={{ width: '100%', transform: [{ translateY: keyboardOffset }] }}>
            <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>{editingExpenseId ? 'Edit Expense' : 'Add Expense'}</Text>
                <TouchableOpacity onPress={() => setIsExpenseModalOpen(false)} style={styles.iconButton}><X size={20} color={colors.textMain} /></TouchableOpacity>
              </View>
              <Text style={styles.inputLabel}>Expense Name</Text>
              <TextInput style={styles.input} value={newName} onChangeText={setNewName} placeholder="e.g. Milk" placeholderTextColor={colors.textSub} />
              <Text style={styles.inputLabel}>Category</Text>
              <View style={styles.categoryPickerRow}>
                {(['Food & Drink', 'Shopping', 'Subscriptions', 'Transport', 'Entertainment', 'Health'] as Category[]).map((cat) => (
                  <TouchableOpacity key={cat} style={[styles.categoryChip, newCategory === cat && styles.activeChip]} onPress={() => setNewCategory(cat)}>
                    <Text style={[styles.chipText, newCategory === cat && styles.activeChipText]}>{cat}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.inputLabel}>Amount (₹)</Text>
              <TextInput style={styles.input} value={newAmount} onChangeText={setNewAmount} placeholder="0.00" keyboardType="numeric" placeholderTextColor={colors.textSub} />
              <TouchableOpacity style={styles.saveButton} onPress={handleSaveExpense}><Text style={styles.saveButtonText}>Save Expense</Text></TouchableOpacity>
            </Pressable>
          </Animated.View>
        </Pressable>
      </Modal>

      <Modal visible={isListModalOpen} animationType="fade" transparent={true}>
        <Pressable style={styles.modalOverlay} onPress={() => setIsListModalOpen(false)}>
          <Animated.View style={{ width: '100%', transform: [{ translateY: keyboardOffset }] }}>
            <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>{editingListId ? 'Edit List' : 'New List'}</Text>
                <TouchableOpacity onPress={() => setIsListModalOpen(false)} style={styles.iconButton}><X size={20} color={colors.textMain} /></TouchableOpacity>
              </View>
              <Text style={styles.inputLabel}>List/Date Title</Text>
              <TextInput style={styles.input} value={newListTitle} onChangeText={setNewListTitle} placeholder="e.g. October 2023" placeholderTextColor={colors.textSub} />
              <Text style={styles.inputLabel}>Total Budget (₹)</Text>
              <TextInput style={styles.input} value={newListBudget} onChangeText={setNewListBudget} placeholder="5000" keyboardType="numeric" placeholderTextColor={colors.textSub} />
              <TouchableOpacity style={styles.saveButton} onPress={handleSaveList}><Text style={styles.saveButtonText}>{editingListId ? 'Save Changes' : 'Create List'}</Text></TouchableOpacity>
            </Pressable>
          </Animated.View>
        </Pressable>
      </Modal>

      <Modal visible={isAuthModalOpen} animationType="fade" transparent={true}>
        <Pressable style={styles.modalOverlay} onPress={() => setIsAuthModalOpen(false)}>
          <Animated.View style={{ width: '100%', transform: [{ translateY: isSignUpMode ? 0 : keyboardOffset }] }}>
            <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>{isSignUpMode ? 'Sign Up' : 'Log In'}</Text>
                <TouchableOpacity onPress={() => setIsAuthModalOpen(false)} style={styles.iconButton}><X size={20} color={colors.textMain} /></TouchableOpacity>
              </View>
              {isSignUpMode && (
                <>
                  <Text style={styles.inputLabel}>Full Name</Text>
                  <TextInput style={styles.input} value={authName} onChangeText={setAuthName} placeholder="Your name" placeholderTextColor={colors.textSub} />
                </>
              )}
              <Text style={styles.inputLabel}>Email Address</Text>
              <TextInput style={styles.input} value={authEmail} onChangeText={setAuthEmail} placeholder="name@domain.com" keyboardType="email-address" autoCapitalize="none" placeholderTextColor={colors.textSub} />
              <Text style={styles.inputLabel}>Password</Text>
              <TextInput style={styles.input} value={authPassword} onChangeText={setAuthPassword} placeholder="••••••••" secureTextEntry autoCapitalize="none" placeholderTextColor={colors.textSub} />
              {isSignUpMode && (
                <>
                  <Text style={styles.inputLabel}>Confirm Password</Text>
                  <TextInput style={styles.input} value={authConfirmPassword} onChangeText={setAuthConfirmPassword} placeholder="••••••••" secureTextEntry autoCapitalize="none" placeholderTextColor={colors.textSub} />
                </>
              )}
              <TouchableOpacity style={styles.saveButton} onPress={handleAuthSubmit} disabled={authLoading}>
                {authLoading ? <ActivityIndicator color={colors.chipActiveText} /> : <Text style={styles.saveButtonText}>{isSignUpMode ? 'Create Account' : 'Sign In'}</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={{ marginTop: 20, alignItems: 'center' }} onPress={() => setIsSignUpMode(!isSignUpMode)}>
                <Text style={{ color: colors.textSub, fontSize: 14 }}>{isSignUpMode ? 'Already have an account? Log In' : "Don't have an account? Sign Up"}</Text>
              </TouchableOpacity>
            </Pressable>
          </Animated.View>
        </Pressable>
      </Modal>

      <Modal visible={isLogoutModalOpen} animationType="fade" transparent={true}>
        <Pressable style={styles.modalOverlay} onPress={() => setIsLogoutModalOpen(false)}>
          <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
            <View style={{ alignItems: 'center', marginBottom: 20 }}>
              <View style={[styles.iconCircle, { width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(239, 68, 68, 0.1)', marginBottom: 16 }]}>
                <LogOut size={28} color={colors.red} />
              </View>
              <Text style={[styles.modalTitle, { textAlign: 'center' }]}>Sign Out?</Text>
              <Text style={{ color: colors.textSub, textAlign: 'center', marginTop: 8, fontSize: 15 }}>
                Your data is synced to the cloud. You can safely log back in at any time.
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity style={[styles.saveButton, { flex: 1, backgroundColor: colors.iconBg }]} onPress={() => setIsLogoutModalOpen(false)}>
                <Text style={[styles.saveButtonText, { color: colors.textMain }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.saveButton, { flex: 1, backgroundColor: colors.red }]} onPress={executeLogout}>
                <Text style={[styles.saveButtonText, { color: '#ffffff' }]}>Log Out</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

    </SafeAreaView>
  );
}

const getStyles = (colors: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  sliderContainer: { flex: 1, flexDirection: 'row' },
  pageContainer: { flex: 1, height: '100%' },
  header: { paddingHorizontal: 24, paddingTop: Platform.OS === 'android' ? 50 : 20, paddingBottom: 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 30, fontWeight: 'bold', color: colors.textMain },
  listHeaderTitle: { color: colors.textSub, fontSize: 15, fontWeight: '500', marginTop: 4 },
  iconButton: { padding: 8, backgroundColor: colors.iconBg, borderRadius: 99 },
  scrollContainer: { flex: 1, paddingHorizontal: 16 },
  scrollContent: { paddingBottom: 140 }, 
  cardContainer: { backgroundColor: colors.card, borderRadius: 24, padding: 8, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  expenseItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 16 },
  borderBottom: { borderBottomWidth: 1, borderBottomColor: colors.border },
  leftSection: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  iconCircle: { width: 42, height: 42, backgroundColor: colors.iconBg, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },  
  expenseName: { fontSize: 16, fontWeight: '600', color: colors.textMain },
  expenseCategory: { fontSize: 12, color: colors.textSub, marginTop: 2 },
  rightSection: { alignItems: 'flex-end' },
  expenseAmount: { fontSize: 16, fontWeight: '600', color: colors.textMain },
  expenseDate: { fontSize: 12, color: colors.textSub, marginTop: 2 },
  textRed: { color: colors.red },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyStateText: { fontSize: 18, fontWeight: 'bold', color: colors.textMain },
  emptyListText: { textAlign: 'center', color: colors.textSub, paddingVertical: 20, fontStyle: 'italic' },
  
  floatingContainer: { position: 'absolute', bottom: 15, left: 24, right: 24, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 },
  totalPill: { height: 56, backgroundColor: colors.pillBg, borderRadius: 28, paddingHorizontal: 24, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.pillBorder, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 4 },
  totalLabel: { fontWeight: 'bold', color: colors.textSub, fontSize: 16 },
  totalValue: { fontWeight: 'bold', color: colors.textMain, fontSize: 16 },
  plusButton: { width: 56, height: 56, backgroundColor: colors.plusBg, borderRadius: 28, alignItems: 'center', justifyContent: 'center',  shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.2, shadowRadius: 12, elevation: 5 },
  
  inlineActions: { flexDirection: 'row', gap: 16, alignItems: 'center', paddingRight: 4 },
  actionBtn: { padding: 8 },

  bottomNav: { height: 60, backgroundColor: colors.navBg, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.border },
  navItem: { alignItems: 'center', justifyContent: 'center', flex: 1, height: '100%' },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalContent: { width: '100%', backgroundColor: colors.card, borderRadius: 24, padding: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.25, shadowRadius: 15, elevation: 10 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: colors.textMain },
  inputLabel: { fontSize: 12, fontWeight: '600', color: colors.textSub, marginBottom: 6 },
  input: { backgroundColor: colors.inputBg, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14, fontSize: 16, color: colors.textMain, marginBottom: 16 },
  categoryPickerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  categoryChip: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.iconBg, borderRadius: 99 },
  activeChip: { backgroundColor: colors.chipActive },
  chipText: { fontSize: 13, color: colors.textSub },
  activeChipText: { color: colors.chipActiveText, fontWeight: '600' },
  saveButton: { backgroundColor: colors.chipActive, borderRadius: 14, padding: 16, alignItems: 'center', marginTop: 12 },
  saveButtonText: { color: colors.chipActiveText, fontSize: 16, fontWeight: '600' },

  profileCard: { backgroundColor: colors.card, padding: 16, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  profileAvatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.iconBg, alignItems: 'center', justifyContent: 'center' },
  profileInfo: { flex: 1 },
  profileName: { fontSize: 18, fontWeight: 'bold', color: colors.textMain },
  profileEmail: { fontSize: 13, color: colors.textSub, marginTop: 2 },

  authContainer: { marginTop: 40, paddingHorizontal: 8 },
  loginBtnFull: { backgroundColor: colors.chipActive, padding: 16, borderRadius: 16, alignItems: 'center' },
  loginBtnText: { color: colors.chipActiveText, fontSize: 16, fontWeight: 'bold' },
  logoutBtnFull: { borderColor: colors.border, padding: 16, borderRadius: 16, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', backgroundColor: colors.card, borderWidth: 1 },
  logoutBtnText: { color: colors.red, fontSize: 16, fontWeight: 'bold' }
});