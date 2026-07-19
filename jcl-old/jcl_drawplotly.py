import plotly.graph_objects as pgo
import plotly.io as pio


# 这里所用版本为5.6.0  对应plotly.js版本2.9.0
class plotlyresult:

    def __init__(self):
        self.targetlist = []
        self.alldata = []
        self.new_layout = {}

    def gettarlist(self, tarlist: list):
        self.targetlist = tarlist

    def draw2dline(self, datadict, drawtype):
        """
        datadict[tarID] = {
        '伤害':{
            'x': [],
            'y': [],
            'desc':[],
            'name':[]
            'color': str,
            },
        }
        """
        for tar in self.targetlist:
            if tar in datadict.keys():
                self.alldata.append(pgo.Scatter(
                    x=datadict[tar][drawtype]['x'],
                    y=datadict[tar][drawtype]['y'],
                    mode="lines",
                    showlegend=True,  # 侧边栏的图例
                    # legendgroup = out_name(name_),
                    # textposition = "middle center",
                    text=datadict[tar][drawtype]['desc'],
                    name=datadict[tar][drawtype]['name'],
                    # textfont = dict(size = 8),
                    marker=dict(color=datadict[tar][drawtype]['color']),
                    line=dict(shape="spline"),
                ))

    def draw2dbar(self, datadict, drawtype):
        for tar in self.targetlist:
            if tar in datadict.keys():
                self.alldata.append(pgo.Bar(
                    x=datadict[tar][drawtype]['x'],
                    y=datadict[tar][drawtype]['y'],
                    base='stack',
                    showlegend=True,  # 侧边栏的图例
                    # legendgroup = out_name(name_),
                    # textposition = "middle center",
                    text=datadict[tar][drawtype]['desc'],
                    textposition='none',
                    name=datadict[tar][drawtype]['name'],
                    # textfont = dict(size = 8),
                    marker=dict(color=datadict[tar][drawtype]['color']),
                ))

    def draw2dPie(self, datadict, drawtype):
        # print(datadict[drawtype]['x'])
        # print(datadict[drawtype]['y'])
        # print(datadict[drawtype]['color'])
        self.alldata.append(pgo.Pie(
            labels=datadict[drawtype]['x'],
            values=datadict[drawtype]['y'],
            showlegend=True,  # 侧边栏的图例
            hoverinfo='label+percent+value',
            # text=datadict[drawtype]['desc'],
            textinfo='label+percent',  # labels+values+text
            textposition='outside',
            textfont=dict(size=12),
            marker=dict(colors=datadict[drawtype]['color'],
                        line=dict(
                            color='#939393',
                            width=1,
                        ),
                        ),
        ))

    def plotlayout(self, chart_name='', yaxis_name=''):
        self.new_layout = pgo.Layout(
            # 注释用 self.layoutannotations生成
            # annotations=[{  # 是一个注释dict形成的list
            #     'x': 0,  # 这个注释的x坐标
            #     'y': 0,  # 这个注释的y坐标
            #     'text': '',  # 这个注释显示的内容文本
            #     # textangle =  # 文字的倾斜角度
            #     'font': {'size': 12},  # 字体设置
            #     'extangle': 45,  # 整体倾斜角度
            # }],  # 在x轴上显示注释
            title=chart_name,
            modebar={'add': ["v1hovermode"]},
            autosize=True,
            plot_bgcolor='#F4F4F4',  # 背景颜色
            # width = 1600,
            height=550,
            # barmode="stack",  # 柱状图模式为堆叠
            # plot_bgcolor="#DDDDDD",
            # hoverlabel= dict(     # 悬停标签设置
            #     bordercolor='#08866D',  # 显示text的文字颜色
            #     align='right',  # x和y轴的数据显示位置
            # ),
            xaxis=dict(title="战斗时间",  # x轴的显示文本
                       # tick0=100,  # 第一个刻度的位置
                       # dtick=1,  # x轴刻度显示的步长
                       tickmode='auto',
                       nticks=10,
                       # tickwidth= 100,
                       # tickcolor='',  # 刻度颜色
                       # tickangle=35,  # 刻度文本倾斜角度
                       # color='',  # x轴的颜色
                       showgrid=False,  # 是否绘制网格线
                       # gridcolor='',  # x轴的网格线颜色
                       # gridwidth=1,  # 网格线的宽度
                       # hoverformat='',  #
                       # linecolor='',  # 轴线颜色
                       ticksuffix='秒',  # 后缀
                       showticksuffix='last',
                       # position=0,  # 坐标轴在绘图中的相对位置 0~1 之间的数
                       # rangeslider = dict(
                       #     visible = True,
                       #     thickness = 0.1,
                       #     autorange = True
                       #     ),
                       ),
            yaxis=dict(title=yaxis_name,  # y轴的显示文本
                       gridcolor='#CDCDCD',  # y轴的网格线颜色
                       # showline=True,
                       # linewidth=5,
                       zeroline=True,
                       zerolinewidth=6,
                       # side='bottom',
                       ))

    def layoutannotations(self, datadict):
        """
        datadict['bossline'] = {
        'x': [],
        'y': [],
        'desc':[]
        }
        """
        temp_annotations = []
        for count in range(len(datadict['x'])):
            temp_annotations.append(
                {
                    'x': datadict['x'][count],  # 这个注释的x坐标
                    'y': 0,  # 这个注释的y坐标
                    'text': datadict['desc'][count],  # 这个注释显示的内容文本
                    'font': {'size': 12},  # 字体设置
                    'textangle': 45,  # 文字的倾斜角度
                }
            )
        self.new_layout['annotations'] = temp_annotations

    def outhtml(self, filename):
        if self.alldata and self.new_layout:
            new_draw = pgo.Figure(data=self.alldata, layout=self.new_layout)
            pio.write_html(new_draw, filename, full_html=True, auto_open=False)
        else:
            print('linedata 或 new_layout 没有生成')

    def outdiv(self):
        if self.alldata and self.new_layout:
            new_draw = pgo.Figure(data=self.alldata, layout=self.new_layout)
            return pio.to_html(new_draw, full_html=False)
        else:
            print('linedata 或 new_layout 没有生成')
            return ''
